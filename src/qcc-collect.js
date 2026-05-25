/**
 * 企查查 MCP 批量采集南昌企业线索
 * 直接调用 get_company_by_query 搜索，存入本地数据库
 */
const { execSync } = require('child_process');
const { getDb } = require('./db');
const path = require('path');

const TOKEN = process.env.QCC_TOKEN ? `Bearer ${process.env.QCC_TOKEN}` : 'Bearer Mu2LZUxmpX14OcBCCVlFEwXYUbDLplIcsJhoMCHZrqvnnuG7';
const QCC_URL = 'https://agent.qcc.com/mcp/company/stream';
const TMP_FILE = path.join(__dirname, '..', 'tmp_qcc.json');

// 搜索关键词 - 南昌各类企业
const SEARCH_QUERIES = [
  // 科技/互联网类（高意向客户）
  '南昌科技有限公司', '南昌信息科技有限公司', '南昌网络科技有限公司',
  '南昌软件有限公司', '南昌电子商务有限公司', '南昌互联网科技有限公司',
  '南昌智能科技有限公司', '南昌数据科技有限公司', '南昌数字科技有限公司',
  // 贸易/商贸类
  '南昌贸易有限公司', '南昌商贸有限公司', '南昌贸易有限公司',
  // 咨询/服务类
  '南昌咨询有限公司', '南昌企业管理有限公司', '南昌教育科技有限公司',
  // 传媒/广告类
  '南昌传媒有限公司', '南昌广告有限公司', '南昌文化创意有限公司',
  // 餐饮/零售类
  '南昌餐饮管理有限公司', '南昌食品有限公司', '南昌零售有限公司',
];

function qccSearch(searchKey) {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'get_company_by_query',
      arguments: { searchKey }
    }
  });

  require('fs').writeFileSync(TMP_FILE, body, 'utf8');

  try {
    const result = execSync(
      `curl.exe -s -X POST "${QCC_URL}" -H "Authorization: ${TOKEN}" -H "Content-Type: application/json; charset=utf-8" -d "@${TMP_FILE}"`,
      { encoding: 'utf8', timeout: 30000 }
    );

    // 解析 SSE 格式
    const dataLine = result.split('\n').find(l => l.startsWith('data:'));
    if (!dataLine) return [];

    const parsed = JSON.parse(dataLine.replace('data: ', ''));
    if (parsed.error) {
      console.log(`   ⚠️ API错误: ${parsed.error.message}`);
      return [];
    }

    const text = parsed.result?.content?.[0]?.text;
    if (!text) return [];

    const data = JSON.parse(text);

    // "未匹配" = 无结果
    if (data['匹配结果'] === '未匹配') return [];

    // "多候选" = 返回候选列表
    if (data['匹配结果'] === '多候选' && data['企业信息']) {
      return data['企业信息'].map(c => ({
        source: '企查查',
        company_name: c['企业名称'],
        credit_code: c['统一社会信用代码'] || '',
        legal_person: (c['法定代表人名称'] || []).join(','),
        status: c['状态'] || '',
        reg_date: c['成立日期'] || '',
        reg_capital: '',
        address: '',
        business_scope: '',
        contact_phone: '',
        city: '南昌市',
        province: '江西省',
        score: calcScore(c),
      }));
    }

    return [];
  } catch (err) {
    console.log(`   ❌ 请求失败: ${err.message}`);
    return [];
  }
}

// 评分：新注册 + 科技类 = 高分
function calcScore(company) {
  let score = 30;
  const name = company['企业名称'] || '';

  // 新公司加分
  if (company['成立日期']) {
    const months = (Date.now() - new Date(company['成立日期']).getTime()) / (1000*60*60*24*30);
    if (months < 6) score += 40;
    else if (months < 12) score += 25;
    else if (months < 24) score += 15;
  }

  // 科技类加分
  const techKw = ['科技','信息','网络','软件','互联网','智能','数据','数字','电子','电商'];
  if (techKw.some(kw => name.includes(kw))) score += 20;

  // 存续状态
  if (company['状态'] === '存续' || company['状态'] === '在业') score += 10;

  return Math.min(score, 100);
}

async function main() {
  const db = getDb();
  console.log(`\n🚀 企查查批量采集开始 - ${new Date().toLocaleString('zh-CN')}`);
  console.log(`   搜索词数: ${SEARCH_QUERIES.length}\n`);

  let totalNew = 0;
  let totalSkip = 0;
  let totalFound = 0;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO leads 
    (source, company_name, credit_code, legal_person, status, reg_date, 
     reg_capital, address, business_scope, contact_phone, city, province, score)
    VALUES 
    (@source, @company_name, @credit_code, @legal_person, @status, @reg_date,
     @reg_capital, @address, @business_scope, @contact_phone, @city, @province, @score)
  `);

  for (let i = 0; i < SEARCH_QUERIES.length; i++) {
    const query = SEARCH_QUERIES[i];
    console.log(`[${i+1}/${SEARCH_QUERIES.length}] 🔍 "${query}"`);

    const companies = qccSearch(query);
    totalFound += companies.length;
    console.log(`   📦 找到 ${companies.length} 条`);

    for (const c of companies) {
      const r = insertStmt.run(c);
      if (r.changes > 0) { totalNew++; } else { totalSkip++; }
    }

    // 每次搜索间隔2秒，避免频率限制
    if (i < SEARCH_QUERIES.length - 1) {
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  const total = db.prepare('SELECT COUNT(*) as c FROM leads').get();
  const high = db.prepare('SELECT COUNT(*) as c FROM leads WHERE score >= 50').get();

  console.log(`\n${'='.repeat(40)}`);
  console.log(`✅ 完成！`);
  console.log(`   搜索: ${SEARCH_QUERIES.length}次 | 发现: ${totalFound}条 | 新增: ${totalNew} | 跳过: ${totalSkip}`);
  console.log(`   数据库总计: ${total.c}条 | 高分: ${high.c}条`);
  console.log('='.repeat(40));

  db.close();
}

main().catch(console.error);

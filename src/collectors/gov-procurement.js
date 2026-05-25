/**
 * 中国政府采购网 & 江西省公共资源交易中心 - 免费招标/采购信息
 */
const http = require('http');
const https = require('https');

// 政府采购网搜索接口
const CCGP_URL = 'http://search.ccgp.gov.cn/bxsearch';

// IT/软件相关关键词
const IT_KEYWORDS = [
  '软件开发', '系统开发', '网站建设', '小程序开发',
  'APP开发', '信息化', '数据平台', '智慧平台',
  'IT运维', '技术服务', '网络工程', '监控系统',
  '办公系统', '管理系统', '数据库', '云服务',
  '网络安全', '信息管理', '数字化', '人工智能',
];

/**
 * 抓取政府采购网的南昌地区IT需求
 */
async function fetchCcgpNanchang() {
  const results = [];

  for (const keyword of IT_KEYWORDS.slice(0, 5)) {
    try {
      const items = await searchCcgp(keyword, '江西');
      results.push(...items);
      // 礼貌间隔，避免被封
      await sleep(2000);
    } catch (err) {
      console.log(`[CCGP] 搜索 "${keyword}" 失败: ${err.message}`);
    }
  }

  return results;
}

/**
 * 搜索政府采购网
 */
function searchCcgp(keyword, region) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      searchtype: '1',
      page_index: '1',
      bidSort: '0',
      buyerName: '',
      projectId: '',
      pinMu: '0',
      bidType: '0',
      dbselect: 'bidx',
      kw: keyword,
      start_time: getDateRange().start,
      end_time: getDateRange().end,
      timeType: '6',
      displayZone: region || '',
      zoneId: '',
      pppStatus: '0',
      agentName: '',
    });

    const url = `${CCGP_URL}?${params.toString()}`;

    http.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml',
      },
      timeout: 15000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const items = parseCcgpHtml(data, keyword);
          resolve(items);
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

/**
 * 解析政府采购网 HTML
 */
function parseCcgpHtml(html, keyword) {
  const items = [];

  // 提取招标公告链接和标题
  const titleRegex = /<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  let match;

  while ((match = titleRegex.exec(html)) !== null) {
    const href = match[1];
    const title = match[2].trim();

    // 只要包含IT相关关键词的
    if (title.length > 5 && isRelevant(title)) {
      items.push({
        source: '政府采购网',
        company_name: title.substring(0, 50),
        business_scope: `招标项目: ${title}`,
        contact_phone: '',
        address: '江西省',
        reg_date: new Date().toISOString().split('T')[0],
        score: 60, // 招标信息评分较高
        detail_url: href,
      });
    }
  }

  return items;
}

/**
 * 判断标题是否与IT/软件相关
 */
function isRelevant(title) {
  const t = title.toLowerCase();
  return IT_KEYWORDS.some(kw => t.includes(kw.toLowerCase())) ||
    t.includes('信息') || t.includes('系统') || t.includes('平台') || t.includes('软件');
}

/**
 * 获取最近30天的日期范围
 */
function getDateRange() {
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    start: start.toISOString().split('T')[0].replace(/-/g, ''),
    end: now.toISOString().split('T')[0].replace(/-/g, ''),
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { fetchCcgpNanchang, IT_KEYWORDS };

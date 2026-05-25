/**
 * 全自动获客系统 - 主入口
 * 
 * 数据源：江西公共资源交易 + 江西市场监管 + 天眼查公开搜索
 * 推送：PushPlus 微信推送
 */

const { getDb } = require('./db');
const { fetchJxTrading, fetchJiangxiAmr, searchTianyancha } = require('./collectors/gov-open-data');
const { scoreLead } = require('./collectors/gsxt');
const { sendPushPlus, formatDailyReport } = require('./notify');
const config = require('../config.json');

async function runOnce() {
  const db = getDb();
  const startTime = Date.now();

  console.log('\n' + '='.repeat(50));
  console.log(`🚀 自动获客系统启动 - ${new Date().toLocaleString('zh-CN')}`);
  console.log('='.repeat(50));

  const taskStmt = db.prepare(`INSERT INTO tasks (task_name, status) VALUES (?, 'running')`);
  const taskResult = taskStmt.run('daily_collect');
  const taskId = taskResult.lastInsertRowid;

  let allLeads = [];

  // 数据源1：江西公共资源交易中心（招标信息）
  console.log('\n📡 [1/4] 采集江西省公共资源交易中心...');
  try {
    const leads = await fetchJxTrading();
    console.log(`   ✅ 采集到 ${leads.length} 条`);
    allLeads.push(...leads);
  } catch (err) {
    console.log(`   ❌ 失败: ${err.message}`);
  }

  // 数据源2：江西省市场监管局
  console.log('\n📡 [2/4] 采集江西省市场监管局...');
  try {
    const leads = await fetchJiangxiAmr();
    console.log(`   ✅ 采集到 ${leads.length} 条`);
    allLeads.push(...leads);
  } catch (err) {
    console.log(`   ❌ 失败: ${err.message}`);
  }

  // 数据源3：天眼查公开搜索（关键词轮询）
  console.log('\n📡 [3/4] 采集天眼查公开搜索...');
  const tycKeywords = [
    '南昌新注册科技公司',
    '南昌软件开发',
    '南昌网站建设',
    '南昌小程序',
  ];
  for (const kw of tycKeywords) {
    try {
      const leads = await searchTianyancha(kw);
      console.log(`   ✅ "${kw}" → ${leads.length} 条`);
      allLeads.push(...leads);
      await sleep(3000);
    } catch (err) {
      console.log(`   ❌ "${kw}" 失败: ${err.message}`);
    }
  }

  // 入库 + 评分
  console.log(`\n🔍 [4/4] 筛选入库 (共 ${allLeads.length} 条)...`);
  let newCount = 0;
  let skipCount = 0;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO leads 
    (source, company_name, credit_code, legal_person, status, reg_date, 
     reg_capital, address, business_scope, contact_phone, city, province, score)
    VALUES 
    (@source, @company_name, @credit_code, @legal_person, @status, @reg_date,
     @reg_capital, @address, @business_scope, @contact_phone, @city, @province, @score)
  `);

  const insertMany = db.transaction((leads) => {
    for (const lead of leads) {
      lead.score = scoreLead(lead);
      lead.credit_code = lead.credit_code || '';
      lead.legal_person = lead.legal_person || '';
      lead.status = lead.status || '';
      lead.reg_capital = lead.reg_capital || '';
      lead.address = lead.address || '';
      lead.contact_phone = lead.contact_phone || '';
      lead.city = lead.city || '南昌市';
      lead.province = lead.province || '江西省';

      const result = insertStmt.run(lead);
      if (result.changes > 0) {
        newCount++;
      } else {
        skipCount++;
      }
    }
  });

  try {
    insertMany(allLeads);
    console.log(`   ✅ 新增 ${newCount} 条 | 重复跳过 ${skipCount} 条`);
  } catch (err) {
    console.log(`   ❌ 入库失败: ${err.message}`);
  }

  // 查询今日高分线索
  const highScoreLeads = db.prepare(`
    SELECT * FROM leads 
    WHERE created_at >= datetime('now', 'localtime', '-1 day')
    ORDER BY score DESC 
    LIMIT 20
  `).all();

  const totalLeads = db.prepare('SELECT COUNT(*) as count FROM leads').get();
  const stats = {
    total: allLeads.length,
    newCount: newCount,
    highScore: highScoreLeads.filter(l => l.score >= 50).length,
    totalInDb: totalLeads.count,
  };

  // 推送通知
  console.log('\n📱 推送通知...');
  if (config.pushplus_token && stats.highScore > 0) {
    const reportHtml = formatDailyReport(highScoreLeads, stats);
    await sendPushPlus(config.pushplus_token, '🎯 今日获客战报', reportHtml);
  } else if (!config.pushplus_token) {
    console.log('   ⏭️ 未配置 PushPlus Token，跳过推送');
  } else {
    console.log('   ⏭️ 无高分线索，跳过推送');
  }

  // 更新任务
  db.prepare(`UPDATE tasks SET status='done', result_count=?, finished_at=datetime('now','localtime') WHERE id=?`)
    .run(newCount, taskId);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n${'='.repeat(50)}`);
  console.log(`✅ 完成！耗时 ${elapsed}s`);
  console.log(`   采集: ${allLeads.length} | 新增: ${newCount} | 高分: ${stats.highScore} | 总库: ${stats.totalInDb}`);
  console.log('='.repeat(50) + '\n');

  db.close();
  return stats;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 定时模式
function startDaemon() {
  const intervalMs = (config.collect_interval_hours || 6) * 60 * 60 * 1000;
  console.log(`🕐 守护模式，每 ${config.collect_interval_hours || 6} 小时自动采集`);
  runOnce().catch(console.error);
  setInterval(() => runOnce().catch(console.error), intervalMs);
}

// 入口
if (process.argv.includes('--daemon')) {
  startDaemon();
} else {
  runOnce().catch(console.error);
}

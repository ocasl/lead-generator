/**
 * 钉钉推送 - 从数据库读取今日线索，推送到钉钉群
 */
const https = require('https');
const { getDb } = require('./db');

const DINGTALK_TOKEN = process.env.DINGTALK_TOKEN || '';

function sendDingTalk(text) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      msgtype: 'markdown',
      markdown: {
        title: '获客战报',
        text: text,
      },
    });

    const url = new URL(`https://oapi.dingtalk.com/robot/send?access_token=${DINGTALK_TOKEN}`);

    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const r = JSON.parse(data);
          if (r.errcode === 0) {
            console.log('✅ 钉钉推送成功');
            resolve(true);
          } else {
            console.log(`❌ 钉钉推送失败: ${r.errmsg}`);
            resolve(false);
          }
        } catch { resolve(false); }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function main() {
  if (!DINGTALK_TOKEN) {
    console.log('未配置 DINGTALK_TOKEN，跳过推送');
    return;
  }

  const db = getDb();

  const total = db.prepare('SELECT COUNT(*) as c FROM leads').get().c;
  const high = db.prepare('SELECT COUNT(*) as c FROM leads WHERE score >= 50').get().c;
  const todayNew = db.prepare(
    "SELECT COUNT(*) as c FROM leads WHERE created_at >= datetime('now', 'localtime', '-1 day')"
  ).get().c;

  const topLeads = db.prepare(
    "SELECT company_name, legal_person, score, reg_date FROM leads WHERE score >= 50 ORDER BY score DESC LIMIT 10"
  ).all();

  let text = `## 获客战报 - ${new Date().toLocaleDateString('zh-CN')}\n\n`;
  text += `- 📊 数据库总计: **${total}** 条\n`;
  text += `- 🆕 今日新增: **${todayNew}** 条\n`;
  text += `- 🔥 高分线索: **${high}** 条\n\n`;

  if (topLeads.length > 0) {
    text += `### TOP 高分企业\n\n`;
    for (const l of topLeads) {
      text += `- **${l.company_name}** (${l.score}分) | 法人: ${l.legal_person} | 注册: ${l.reg_date}\n`;
    }
  }

  text += `\n---\n自动采集 · 全自动获客系统`;

  sendDingTalk(text).then(() => db.close());
}

main();

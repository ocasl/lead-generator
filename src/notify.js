/**
 * 通知模块 - PushPlus 微信推送
 */
const https = require('https');

const PUSHPLUS_URL = 'http://www.pushplus.plus/send';

/**
 * 发送 PushPlus 推送
 * @param {string} token - PushPlus Token
 * @param {string} title - 标题
 * @param {string} content - HTML 内容
 */
async function sendPushPlus(token, title, content) {
  if (!token) {
    console.log('[Notify] 未配置 PushPlus Token，跳过推送');
    return false;
  }

  return new Promise((resolve) => {
    const postData = JSON.stringify({
      token: token,
      title: title,
      content: content,
      template: 'html',
    });

    const url = new URL(PUSHPLUS_URL);
    const options = {
      hostname: url.hostname,
      port: 80,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 10000,
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (result.code === 200) {
            console.log('[Notify] 推送成功！');
            resolve(true);
          } else {
            console.log(`[Notify] 推送失败: ${result.msg}`);
            resolve(false);
          }
        } catch {
          resolve(false);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`[Notify] 推送异常: ${err.message}`);
      resolve(false);
    });

    req.write(postData);
    req.end();
  });
}

/**
 * 生成今日战报 HTML
 */
function formatDailyReport(leads, stats) {
  let html = `<h2>📊 今日获客战报</h2>`;
  html += `<p>共采集 <b>${stats.total}</b> 条线索 | 新增 <b>${stats.newCount}</b> 条 | 高分 <b>${stats.highScore}</b> 条</p>`;
  html += `<hr>`;

  if (leads.length === 0) {
    html += `<p>今日暂无新线索 😴</p>`;
    return html;
  }

  html += `<h3>🔥 高分线索 TOP 10</h3>`;
  html += `<table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;">`;
  html += `<tr><th>企业名称</th><th>来源</th><th>评分</th><th>联系方式</th><th>经营范围</th></tr>`;

  for (const lead of leads.slice(0, 10)) {
    html += `<tr>
      <td>${lead.company_name}</td>
      <td>${lead.source}</td>
      <td>${lead.score}</td>
      <td>${lead.contact_phone || lead.contact_email || '-'}</td>
      <td>${(lead.business_scope || '').substring(0, 60)}...</td>
    </tr>`;
  }

  html += `</table>`;
  html += `<p><i>数据自动采集，仅供参考</i></p>`;

  return html;
}

const http = require('http');

module.exports = { sendPushPlus, formatDailyReport };

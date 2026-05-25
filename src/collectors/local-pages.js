/**
 * 58同城 / 赶集网 / 百度爱采购 - 本地企业需求采集
 */
const https = require('https');

// 南昌本地企业服务需求关键词
const DEMAND_KEYWORDS = [
  '网站建设', '小程序开发', '软件开发', 'APP开发',
  '企业官网', '商城系统', '管理系统', 'ERP系统',
  'CRM系统', 'OA系统', '数据分析', 'IT外包',
];

/**
 * 从58同城搜索南昌地区IT服务需求
 */
async function fetch58Nanchang() {
  const results = [];

  for (const keyword of DEMAND_KEYWORDS.slice(0, 4)) {
    try {
      const items = await search58(keyword);
      results.push(...items);
      await sleep(2000);
    } catch (err) {
      console.log(`[58] 搜索 "${keyword}" 失败: ${err.message}`);
    }
  }

  return results;
}

/**
 * 搜索58同城
 */
function search58(keyword) {
  return new Promise((resolve, reject) => {
    const url = `https://nc.58.com/pn1/?key=${encodeURIComponent(keyword)}`;

    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
      timeout: 15000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const items = parse58Html(data, keyword);
          resolve(items);
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

/**
 * 解析58同城 HTML
 */
function parse58Html(html, keyword) {
  const items = [];

  // 58同城的结构解析
  const titleRegex = /class="[^"]*title[^"]*"[^>]*>[^<]*<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  let match;

  while ((match = titleRegex.exec(html)) !== null) {
    const href = match[1];
    const title = match[2].trim();

    if (title.length > 5 && !title.includes('推广')) {
      items.push({
        source: '58同城',
        company_name: title.substring(0, 40),
        business_scope: `需求: ${title} (${keyword})`,
        contact_phone: '',
        address: '南昌市',
        reg_date: new Date().toISOString().split('T')[0],
        score: 50,
        detail_url: href.startsWith('http') ? href : `https://nc.58.com${href}`,
      });
    }
  }

  return items;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { fetch58Nanchang, DEMAND_KEYWORDS };

/**
 * 百度爱企查 - 免费企业信息搜索
 * aiqicha.baidu.com 是百度旗下免费企业查询平台
 * 搜索接口相对宽松，无需登录即可访问
 */

const https = require('https');

/**
 * 爱企查搜索接口
 */
async function searchAiqicha(keyword) {
  return new Promise((resolve) => {
    const url = `https://aiqicha.baidu.com/s?q=${encodeURIComponent(keyword)}&t=0`;

    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Referer': 'https://aiqicha.baidu.com/',
      },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        console.log(`   [AQC] 重定向: ${res.headers.location}`);
        resolve([]);
        return;
      }

      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const items = parseAiqicha(data, keyword);
          resolve(items);
        } catch (err) {
          console.log(`   [AQC] 解析失败: ${err.message}`);
          resolve([]);
        }
      });
    }).on('error', (err) => {
      console.log(`   [AQC] 请求失败: ${err.message}`);
      resolve([]);
    });
  });
}

function parseAiqicha(html, keyword) {
  const items = [];
  // 尝试从 JSON 数据中提取
  const jsonMatch = html.match(/window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});?\s*<\/script>/);
  if (jsonMatch) {
    try {
      const data = JSON.parse(jsonMatch[1]);
      if (data.searchResult && data.searchResult.list) {
        for (const item of data.searchResult.list) {
          items.push({
            source: '爱企查',
            company_name: item.entName || item.name || '',
            credit_code: item.unifyCode || '',
            legal_person: item.legalPerson || '',
            status: item.regStatus || '',
            reg_date: item.estiblishTime || '',
            reg_capital: item.regCapital || '',
            address: item.address || '',
            business_scope: (item.scope || '').substring(0, 200),
            city: extractCity(item.address || ''),
            province: '江西省',
          });
        }
      }
    } catch (e) {
      // JSON 解析失败，用正则兜底
    }
  }

  // 正则兜底提取
  if (items.length === 0) {
    const nameRegex = /entName['":\s]+['"]([^'"]+)['"]/g;
    let match;
    while ((match = nameRegex.exec(html)) !== null) {
      items.push({
        source: '爱企查',
        company_name: match[1],
        reg_date: new Date().toISOString().split('T')[0],
        address: '南昌市',
        city: '南昌市',
        province: '江西省',
        score: 40,
      });
    }
  }

  return items;
}

function extractCity(address) {
  if (!address) return '南昌市';
  if (address.includes('南昌')) return '南昌市';
  const match = address.match(/(.*?市)/);
  return match ? match[1] : address;
}

module.exports = { searchAiqicha };

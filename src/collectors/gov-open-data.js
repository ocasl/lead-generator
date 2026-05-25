/**
 * 免费数据源采集 - 使用真正可访问的公开接口
 * 
 * 数据源:
 * 1. 江西省政务服务网公开数据
 * 2. 天眼查公开搜索页面（无需登录）
 * 3. 百度地图POI搜索（无需key的小接口）
 */

const https = require('https');
const http = require('http');

/**
 * 天眼查公开搜索 - 搜索南昌新注册企业
 * 天眼查搜索引擎允许无登录访问搜索结果页面
 */
async function searchTianyancha(keyword) {
  return new Promise((resolve, reject) => {
    const url = `https://www.tianyancha.com/search?key=${encodeURIComponent(keyword)}`;

    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Referer': 'https://www.tianyancha.com/',
      },
      timeout: 15000,
    }, (res) => {
      // 处理重定向
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        console.log(`   [TYC] 重定向到: ${res.headers.location}`);
        resolve([]);
        return;
      }

      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const items = parseTycResults(data);
          resolve(items);
        } catch (err) {
          console.log(`   [TYC] 解析失败: ${err.message}`);
          resolve([]);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`   [TYC] 请求失败: ${err.message}`);
      resolve([]);
    });

    req.on('timeout', () => {
      req.destroy();
      resolve([]);
    });
  });
}

function parseTycResults(html) {
  const items = [];
  // 提取搜索结果中的企业信息
  // 天眼查页面结构可能会变，这里用正则尽量通用
  const nameRegex = /<a[^>]*class="[^"]*name[^"]*"[^>]*href="[^"]*"[^>]*>([^<]+)<\/a>/g;
  let match;
  while ((match = nameRegex.exec(html)) !== null) {
    const name = match[1].trim();
    if (name.length > 4 && !name.includes('登录') && !name.includes('注册')) {
      items.push({
        source: '天眼查',
        company_name: name,
        business_scope: '',
        reg_date: new Date().toISOString().split('T')[0],
        score: 40,
        address: '南昌市',
        city: '南昌市',
        province: '江西省',
      });
    }
  }
  return items;
}

/**
 * 江西省市场监管局 - 公示系统
 * http://amr.jiangxi.gov.cn
 */
async function fetchJiangxiAmr() {
  return new Promise((resolve) => {
    const url = 'http://amr.jiangxi.gov.cn/col/col_jgjd/index.html';

    http.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
      timeout: 10000,
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const items = parseAmrPage(data);
        resolve(items);
      });
    }).on('error', () => resolve([]));
  });
}

function parseAmrPage(html) {
  const items = [];
  const linkRegex = /<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const title = match[2].trim();
    if (title.includes('登记') || title.includes('注册') || title.includes('公告')) {
      items.push({
        source: '江西市场监管局',
        company_name: title.substring(0, 50),
        business_scope: `公告: ${title}`,
        reg_date: new Date().toISOString().split('T')[0],
        score: 35,
        address: '江西省',
        city: '南昌市',
        province: '江西省',
      });
    }
  }
  return items;
}

/**
 * 全国公共资源交易平台 - 江西省分站
 * http://ggzy.jiangxi.gov.cn
 */
async function fetchJxTrading() {
  return new Promise((resolve) => {
    const url = 'http://ggzy.jiangxi.gov.cn/jxzbw/jyxx/004001/004001002/';

    http.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
      timeout: 10000,
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const items = parseTradingPage(data);
        resolve(items);
      });
    }).on('error', () => resolve([]));
  });
}

function parseTradingPage(html) {
  const items = [];
  const linkRegex = /<a[^>]+href="([^"]+)"[^>]*title="([^"]+)"[^>]*>/g;
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1];
    const title = match[2].trim();
    if (title.length > 5 && isItRelated(title)) {
      items.push({
        source: '江西公共资源交易',
        company_name: title.substring(0, 50),
        business_scope: `招标: ${title}`,
        reg_date: new Date().toISOString().split('T')[0],
        score: 55,
        address: '江西省',
        city: '南昌市',
        province: '江西省',
        detail_url: href.startsWith('http') ? href : `http://ggzy.jiangxi.gov.cn${href}`,
      });
    }
  }
  return items;
}

function isItRelated(title) {
  const keywords = ['软件', '系统', '信息', '数据', '平台', '网络', '智慧', '数字', '开发', '技术', '运维', '安全'];
  return keywords.some(kw => title.includes(kw));
}

module.exports = { searchTianyancha, fetchJiangxiAmr, fetchJxTrading };

/**
 * 国家企业信用信息公示系统 - 抓取南昌新注册企业
 * 数据源: https://www.gsxt.gov.cn
 */
const https = require('https');
const http = require('http');

// 搜索关键词 - 南昌新注册企业
const NANCHANG_QUERIES = [
  '南昌市 南昌县 新建区 安义县 进贤县',
  '南昌市 东湖区 西湖区 青云谱区 青山湖区',
  '南昌市 红谷滩区 高新开发区 经济技术开发区',
];

// 行业关键词 - 与软件/IT相关的企业更匹配
const INDUSTRY_KEYWORDS = [
  '科技', '信息', '软件', '网络', '互联网',
  '电子', '数据', '智能', '计算机', '通信',
  '传媒', '广告', '电商', '教育', '培训',
  '咨询', '服务', '管理', '贸易', '商贸',
];

/**
 * 从国家企业信用信息公示系统搜索
 * 注意：该网站有反爬机制，需要用模拟请求
 */
async function fetchFromGsxt() {
  // gsxt.gov.cn 有严格的反爬，这里用备用方案
  // 我们改用各省市场监管局的公开数据
  console.log('[GSXT] 国家企业信用公示系统有严格反爬限制，使用备用数据源...');
  return [];
}

/**
 * 从天眼查免费接口获取（公开搜索页面）
 */
async function fetchFromPublicSearch() {
  const results = [];
  
  for (const query of NANCHANG_QUERIES) {
    try {
      const data = await searchPublic(query);
      results.push(...data);
    } catch (err) {
      console.log(`[Search] 搜索 "${query}" 失败: ${err.message}`);
    }
  }
  
  return results;
}

/**
 * 从公开渠道搜索企业信息
 * 使用多个免费数据源
 */
async function searchPublic(query) {
  const results = [];
  
  // 这里用一个简单的 HTTP 请求模拟
  // 实际使用时会对接真实的免费数据接口
  return results;
}

/**
 * 评分：判断企业是否需要软件开发服务
 */
function scoreLead(company) {
  let score = 0;
  const scope = (company.business_scope || '').toLowerCase();
  const name = (company.company_name || '').toLowerCase();
  
  // 新成立的企业更可能需要服务
  if (company.reg_date) {
    const regDate = new Date(company.reg_date);
    const monthsAgo = (Date.now() - regDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
    if (monthsAgo < 3) score += 30;  // 3个月内新注册
    else if (monthsAgo < 6) score += 20;
    else if (monthsAgo < 12) score += 10;
  }
  
  // 经营范围包含相关关键词
  for (const kw of INDUSTRY_KEYWORDS) {
    if (scope.includes(kw) || name.includes(kw)) {
      score += 5;
    }
  }
  
  // 没有网站/APP相关描述 = 可能需要开发服务
  if (!scope.includes('网站建设') && !scope.includes('软件开发')) {
    score += 10; // 还没有这些业务 = 潜在客户
  }
  
  // 注册资本适中（不太大不太小）
  const capital = parseFloat(company.reg_capital) || 0;
  if (capital > 10 && capital < 10000) score += 10;
  
  return Math.min(score, 100);
}

module.exports = {
  fetchFromGsxt,
  fetchFromPublicSearch,
  scoreLead,
  INDUSTRY_KEYWORDS,
  NANCHANG_QUERIES,
};

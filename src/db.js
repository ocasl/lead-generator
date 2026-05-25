/**
 * 数据库模块 - SQLite 存储线索
 */
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'leads.db');

function getDb() {
  const fs = require('fs');
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  // 建表
  db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,           -- 数据来源
      company_name TEXT NOT NULL,     -- 企业名称
      credit_code TEXT,               -- 统一社会信用代码
      legal_person TEXT,              -- 法定代表人
      status TEXT,                    -- 登记状态
      reg_date TEXT,                  -- 注册日期
      reg_capital TEXT,               -- 注册资本
      address TEXT,                   -- 注册地址
      business_scope TEXT,            -- 经营范围
      contact_phone TEXT,             -- 联系电话
      contact_email TEXT,             -- 邮箱
      city TEXT DEFAULT '南昌',       -- 城市
      province TEXT DEFAULT '江西省', -- 省份
      industry TEXT,                  -- 行业分类
      score INTEGER DEFAULT 0,       -- 匹配评分
      contacted INTEGER DEFAULT 0,   -- 是否已触达
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime')),
      UNIQUE(source, company_name)   -- 去重
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_name TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      result_count INTEGER DEFAULT 0,
      error_msg TEXT,
      started_at TEXT DEFAULT (datetime('now', 'localtime')),
      finished_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_leads_city ON leads(city);
    CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(score);
    CREATE INDEX IF NOT EXISTS idx_leads_contacted ON leads(contacted);
  `);

  return db;
}

module.exports = { getDb };

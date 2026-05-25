const { getDb } = require('./src/db');
const db = getDb();

console.log('=== 🔥 高分线索 TOP 20 ===\n');
const top = db.prepare('SELECT company_name, credit_code, legal_person, reg_date, status, score, source FROM leads WHERE score >= 50 ORDER BY score DESC LIMIT 20').all();
top.forEach((l, i) => {
  console.log(`${i+1}. [${l.score}分] ${l.company_name}`);
  console.log(`   法人: ${l.legal_person} | 状态: ${l.status} | 注册: ${l.reg_date}`);
  console.log(`   信用代码: ${l.credit_code}`);
});

console.log('\n=== 📊 统计 ===');
console.log('总线索:', db.prepare('SELECT COUNT(*) as c FROM leads').get().c);
console.log('高分(≥50):', db.prepare('SELECT COUNT(*) as c FROM leads WHERE score>=50').get().c);
console.log('科技类:', db.prepare("SELECT COUNT(*) as c FROM leads WHERE company_name LIKE '%科技%'").get().c);
db.close();

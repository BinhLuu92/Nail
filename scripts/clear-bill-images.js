const path = require('path')
const sqlite3 = require('sqlite3')
const { open } = require('sqlite')

async function clearBillImages() {
  const dbPath = path.join(__dirname, '../db/database.db')
  console.log(`Connecting to SQLite DB at: ${dbPath}`)

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })

  // Ensure bill_hinh_anh table exists
  await db.exec(`
    CREATE TABLE IF NOT EXISTS bill_hinh_anh (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      nhan_vien_id TEXT,
      storage_path TEXT NOT NULL,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      ghi_chu TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // Ensure images_json column exists on bills table
  try {
    await db.exec('ALTER TABLE bills ADD COLUMN images_json TEXT;')
  } catch (e) {
    // Column already exists or table doesn't exist yet
  }

  // 1. Delete all rows in bill_hinh_anh
  const delRes = await db.run('DELETE FROM bill_hinh_anh;')
  console.log(`✔ Deleted ${delRes.changes || 0} rows from bill_hinh_anh table.`)

  // 2. Clear images_json column in bills table if bills table exists
  try {
    const updRes = await db.run("UPDATE bills SET images_json = '[]';")
    console.log(`✔ Updated images_json = '[]' for ${updRes.changes || 0} rows in bills table.`)
  } catch (err) {
    console.log(`⚠️ Bills table update note: ${err.message}`)
  }

  console.log('✅ Bill images data cleared successfully on local SQLite DB!')
  await db.close()
}

clearBillImages()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Error clearing bill images:', err)
    process.exit(1)
  })

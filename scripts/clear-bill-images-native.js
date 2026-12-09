const path = require('path')
const sqlite3 = require('sqlite3').verbose()

const dbPath = path.join(__dirname, '../db/database.db')
console.log('Opening DB:', dbPath)

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to open DB:', err)
    process.exit(1)
  }

  db.serialize(() => {
    db.run(`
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

    db.run('ALTER TABLE bills ADD COLUMN images_json TEXT;', (err) => {
      // Ignore if column already exists
    })

    db.run('DELETE FROM bill_hinh_anh;', function (err) {
      if (err) console.error('Error deleting bill_hinh_anh:', err)
      else console.log(`✔ Deleted ${this.changes} rows from bill_hinh_anh`)
    })

    db.run("UPDATE bills SET images_json = '[]';", function (err) {
      if (err) console.error('Error updating bills images_json:', err)
      else console.log(`✔ Updated ${this.changes} rows in bills table (images_json = '[]')`)
    })
  })

  db.close(() => {
    console.log('✅ Done clearing bill images natively!')
    process.exit(0)
  })
})

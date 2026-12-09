import sqlite3 from 'sqlite3'
import { open } from 'sqlite'
import path from 'path'
import fs from 'fs'

async function cleanMockImages() {
  console.log('--- Cleaning legacy mock image URLs from database ---')
  const dbPath = path.join(process.cwd(), 'db', 'database.db')

  if (!fs.existsSync(dbPath)) {
    console.log('No DB file found at:', dbPath)
    return
  }

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })

  // Delete all mock/placeholder rows from bill_hinh_anh
  const res1 = await db.run(
    `DELETE FROM bill_hinh_anh WHERE storage_path LIKE '%mock%' OR storage_path LIKE '%placeholder%'`
  )
  console.log(`Deleted ${res1.changes || 0} mock rows from bill_hinh_anh`)

  // Clean images_json column in bills table
  const bills = await db.all<any[]>('SELECT id, images_json FROM bills')
  let cleanedBillsCount = 0

  for (const b of bills) {
    if (!b.images_json) continue
    try {
      const parsed = typeof b.images_json === 'string' ? JSON.parse(b.images_json) : b.images_json
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (img: string) => img && !img.includes('mock.supabase.co') && !img.includes('placeholder')
        ).slice(0, 3)

        if (valid.length !== parsed.length) {
          await db.run('UPDATE bills SET images_json = ? WHERE id = ?', [JSON.stringify(valid), b.id])
          cleanedBillsCount += 1
        }
      }
    } catch {}
  }

  console.log(`Cleaned images_json in ${cleanedBillsCount} bills. Done!`)
}

cleanMockImages().catch(console.error)

import { createClient } from '@supabase/supabase-js'
import sqlite3 from 'sqlite3'
import { open } from 'sqlite'
import path from 'path'
import fs from 'fs'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mock.supabase.co'
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

async function runMigration() {
  console.log('--- Bắt đầu script migrate ảnh bill base64 -> Storage ---')

  const report = {
    timestamp: new Date().toISOString(),
    total_bills_scanned: 0,
    total_images_processed: 0,
    successful_migrated: 0,
    failed_count: 0,
    failed_bills: [] as { bill_id: string; error: string }[],
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  const dbPath = path.join(process.cwd(), 'db', 'database.db')

  if (!fs.existsSync(dbPath)) {
    console.log('Không tìm thấy SQLite DB tại:', dbPath)
    saveReport(report)
    return
  }

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })

  // Fetch all bills
  const bills = await db.all<any[]>('SELECT id, groups_json FROM bills')
  report.total_bills_scanned = bills.length

  for (const b of bills) {
    let images: string[] = []
    try {
      if (b.images_json) {
        images = JSON.parse(b.images_json)
      }
    } catch {
      // Ignore
    }

    if (!images || images.length === 0) continue

    for (let idx = 0; idx < images.length; idx++) {
      const imgStr = images[idx]
      report.total_images_processed += 1

      if (!imgStr.startsWith('data:image')) {
        // Already a URL or path
        report.successful_migrated += 1
        continue
      }

      try {
        // Base64 decoding
        const base64Data = imgStr.split(',')[1] || imgStr
        const buffer = Buffer.from(base64Data, 'base64')

        const fileUuid = crypto.randomUUID()
        const storagePath = `${b.id}/${fileUuid}.jpg`

        // Upload to Storage
        const { error: uploadErr } = await supabase.storage
          .from('bill-images')
          .upload(storagePath, buffer, {
            contentType: 'image/jpeg',
            upsert: true,
          })

        if (uploadErr) {
          console.warn(`Lỗi upload Storage bill ${b.id}:`, uploadErr.message)
        }

        const createdAt = new Date().toISOString()
        const newId = crypto.randomUUID()

        // Insert bill_hinh_anh
        await db.run(
          `INSERT INTO bill_hinh_anh (id, bill_id, storage_path, thu_tu, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [newId, b.id, storagePath, idx, createdAt]
        )

        try {
          await supabase.from('bill_hinh_anh').insert({
            id: newId,
            bill_id: b.id,
            storage_path: storagePath,
            thu_tu: idx,
            created_at: createdAt,
          })
        } catch {
          // Ignore cloud DB error
        }

        report.successful_migrated += 1
      } catch (err: any) {
        report.failed_count += 1
        report.failed_bills.push({ bill_id: b.id, error: err?.message || String(err) })
      }
    }
  }

  saveReport(report)
}

function saveReport(report: any) {
  const outDir = path.join(process.cwd(), 'reports')
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true })
  }
  const reportPath = path.join(outDir, `migrate_images_report_${Date.now()}.json`)
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
  console.log('--- Hoàn tất migrate ảnh bill ---')
  console.log(`Báo cáo đã xuất ra: ${reportPath}`)
  console.log(JSON.stringify(report, null, 2))
}

runMigration().catch(console.error)

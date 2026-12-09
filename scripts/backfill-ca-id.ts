import { getDb } from '../src/lib/db'
import fs from 'fs'
import path from 'path'

async function runBackfill() {
  console.log('=== START BACKFILL BILL CA_ID ===')
  const db = await getDb()

  const shifts = await db.all<any[]>('SELECT * FROM ca_lam_viec ORDER BY mo_ca_luc ASC')
  const bills = await db.all<any[]>('SELECT id, created_at, thanh_toan_luc, status, ca_id FROM bills WHERE ca_id IS NULL AND is_deleted = 0')

  console.log(`Tìm thấy ${shifts.length} ca làm việc và ${bills.length} hóa đơn chưa có ca_id.`)

  let updatedCount = 0
  let unassignedCount = 0
  const report: any[] = []

  for (const b of bills) {
    const timeStr = b.thanh_toan_luc || b.created_at
    const timeMs = new Date(timeStr).getTime()

    let matchedCa: any = null
    for (const s of shifts) {
      const openMs = new Date(s.mo_ca_luc).getTime()
      const closeMs = s.dong_ca_luc ? new Date(s.dong_ca_luc).getTime() : Date.now()
      if (timeMs >= openMs && timeMs <= closeMs) {
        matchedCa = s
        break
      }
    }

    if (matchedCa) {
      await db.run('UPDATE bills SET ca_id = ? WHERE id = ?', [matchedCa.id, b.id])
      updatedCount++
      report.push({ bill_id: b.id, status: b.status, time: timeStr, ca_id: matchedCa.id, ca_ten: matchedCa.ten_ca })
    } else {
      unassignedCount++
      report.push({ bill_id: b.id, status: b.status, time: timeStr, ca_id: null, note: 'Không thuộc khung giờ ca nào' })
    }
  }

  const reportPath = path.join(process.cwd(), 'db', `backfill_ca_id_report_${Date.now()}.json`)
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))

  console.log(`✔ Đã cập nhật ca_id cho ${updatedCount} hóa đơn.`)
  console.log(`✔ Bỏ qua ${unassignedCount} hóa đơn không thuộc ca nào.`)
  console.log(`Report lưu tại: ${reportPath}`)
}

runBackfill().catch(console.error)

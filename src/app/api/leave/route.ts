import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { donNghiPhepSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

export const GET = withLogging('/api/leave', 'GET_LEAVE_REQUESTS', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM don_nghi_phep ORDER BY created_at DESC')
    if (Array.isArray(rows)) {
      return NextResponse.json(rows)
    }
  } catch (err) {
    console.warn('Failed to fetch leave requests from SQLite DB:', err)
  }
  return NextResponse.json([])
})

export const POST = withLogging('/api/leave', 'CREATE_LEAVE_REQUEST', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const parsed = donNghiPhepSchema.parse(body)
    const db = await getDb()

    const id = `dnp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
    const now = new Date().toISOString()

    const staffRow = await db.get<any>('SELECT ho_ten FROM nhan_vien WHERE id = ?', [parsed.nhan_vien_id])
    const partnerRow = parsed.doi_voi_nv_id ? await db.get<any>('SELECT ho_ten FROM nhan_vien WHERE id = ?', [parsed.doi_voi_nv_id]) : null

    await db.run(`
      INSERT INTO don_nghi_phep (id, nhan_vien_id, nhan_vien_ten, loai, ngay_ap_dung, ly_do, doi_voi_nv_id, doi_voi_nv_ten, trang_thai, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id,
      parsed.nhan_vien_id,
      staffRow?.ho_ten || 'Nhân viên',
      parsed.loai,
      parsed.ngay_ap_dung,
      parsed.ly_do,
      parsed.doi_voi_nv_id || null,
      partnerRow?.ho_ten || null,
      'cho_duyet',
      now
    ])

    return NextResponse.json({ success: true, id })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi tạo đơn nghỉ phép' }, { status: 400 })
  }
})

const updateLeaveStatusSchema = z.object({
  id: z.string(),
  trang_thai: z.enum(['da_duyet', 'tu_choi']),
  nguoi_duyet_id: z.string(),
  ly_do_tu_choi: z.string().optional()
})

export const PUT = withLogging('/api/leave', 'UPDATE_LEAVE_STATUS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const parsed = updateLeaveStatusSchema.parse(body)
    const db = await getDb()
    const now = new Date().toISOString()

    await db.run(`
      UPDATE don_nghi_phep
      SET trang_thai = ?, nguoi_duyet_id = ?, ly_do_tu_choi = ?, updated_at = ?
      WHERE id = ?
    `, [parsed.trang_thai, parsed.nguoi_duyet_id, parsed.ly_do_tu_choi || null, now, parsed.id])

    const updated = await db.get<any>('SELECT * FROM don_nghi_phep WHERE id = ?', [parsed.id])

    if (parsed.trang_thai === 'da_duyet' && updated) {
      if (updated.loai === 'nghi_phep') {
        const lcId = `lc-${updated.nhan_vien_id}-${updated.ngay_ap_dung}`
        await db.run(`
          INSERT INTO lich_ca (id, nhan_vien_id, ngay, ca, gio_bat_dau, gio_ket_thuc, ghi_chu)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(nhan_vien_id, ngay) DO UPDATE SET
            ca = 'nghi', ghi_chu = 'Nghỉ phép theo đơn đã duyệt'
        `, [lcId, updated.nhan_vien_id, updated.ngay_ap_dung, 'nghi', '08:30', '17:30', 'Nghỉ phép theo đơn đã duyệt'])
      }
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi cập nhật trạng thái đơn' }, { status: 400 })
  }
})

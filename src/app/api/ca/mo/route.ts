import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { getSuggestTonDau } from '@/lib/so-quy'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const moCaSchema = z.object({
  ten_ca: z.string().min(1, 'Tên ca không được để trống'),
  ton_dau: z.number().int().nonnegative('Tồn đầu ca phải là số không âm'),
  ly_do_lech_ban_giao: z.string().nullable().optional(),
  danh_sach_nhan_vien: z.union([z.array(z.string()), z.string()]).nullable().optional(),
})

function getStaffNameFromCookie(request: Request): { id: string; name: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-letan', name: 'Lễ tân' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      id: parsed.id || 'acc-letan',
      name: parsed.ho_ten || 'Lễ tân',
    }
  } catch {
    return { id: 'acc-letan', name: 'Lễ tân' }
  }
}

export const POST = withLogging('/api/ca/mo', 'OPEN_SHIFT', async (requestId, request: Request) => {
  const body = await request.json()
  const parsed = moCaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu mở ca không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { ten_ca, ton_dau, ly_do_lech_ban_giao, danh_sach_nhan_vien } = parsed.data
  const user = getStaffNameFromCookie(request)
  const staffJson = Array.isArray(danh_sach_nhan_vien)
    ? JSON.stringify(danh_sach_nhan_vien)
    : (danh_sach_nhan_vien || null)

  const result = await withTransaction(async (db) => {
    // 1. Enforce max 1 open shift on server
    const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' LIMIT 1')
    if (openCa) {
      const timeStr = openCa.mo_ca_luc ? new Date(openCa.mo_ca_luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''
      return {
        status: 409,
        error: `Đang có ca "${openCa.ten_ca}" do ${openCa.nhan_vien_mo_ca} mở lúc ${timeStr || openCa.mo_ca_luc}. Vui lòng kết ca hiện tại trước khi mở ca mới.`,
      }
    }

    const suggestTonDau = await getSuggestTonDau(db)
    if (ton_dau !== suggestTonDau && !ly_do_lech_ban_giao?.trim()) {
      return {
        status: 400,
        error: `Số tiền tồn đầu (${ton_dau.toLocaleString()}đ) khác với tiền để lại của ca trước (${suggestTonDau.toLocaleString()}đ). Vui lòng nhập lý do giải trình lệch bàn giao.`,
      }
    }

    const nowIso = new Date().toISOString()
    const todayDate = nowIso.split('T')[0]
    const caId = `ca-${Date.now()}`

    // Resolve fresh user name from DB if account was renamed
    let realUserName = user.name
    if (user.id) {
      const dbAcc = await db.get<any>('SELECT ho_ten FROM accounts WHERE id = ?', [user.id])
      if (dbAcc?.ho_ten) realUserName = dbAcc.ho_ten
    }

    await db.run(
      `INSERT INTO ca_lam_viec (
        id, ngay, ten_ca, nhan_vien_mo_ca, nhan_vien_mo_ca_id, ton_dau, ton_dau_goi_y,
        ly_do_lech_ban_giao, trang_thai, mo_ca_luc, danh_sach_nhan_vien
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dang_mo', ?, ?)`,
      [caId, todayDate, ten_ca, realUserName, user.id, ton_dau, suggestTonDau, ly_do_lech_ban_giao || null, nowIso, staffJson]
    )

    return { status: 200, ca_id: caId }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ success: true, ca_id: result.ca_id })
})

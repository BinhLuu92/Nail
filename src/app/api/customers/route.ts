import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { customerSchema } from '@/lib/schemas'
import type { Customer } from '@/lib/bill-store'

interface CustomerRow {
  id: string
  ho_ten: string
  sdt: string
  sinh_nhat: string | null
  ghi_chu: string | null
  so_lan_ghe: number
  tong_chi_tieu: number
  so_du_the: number
  hang_khach_hang: string
  ngay_tao: string
  created_at: string
  lan_den_cuoi: string | null
}

/** Hạng = bậc cao nhất có ngưỡng doanh số ≤ tổng chi tiêu (đọc từ bảng hang_khach_hang, không hardcode) */
function tinhHang(tongChiTieu: number, tiers: { ten: string; nguong_doanh_so: number }[], fallback: string): string {
  let hang: string | null = null
  for (const t of tiers) {
    if (tongChiTieu >= t.nguong_doanh_so) hang = t.ten
  }
  return hang || fallback
}

export const GET = withLogging('/api/customers', 'GET_CUSTOMERS', async () => {
  const db = await getDb()
  const rows = await db.all<CustomerRow[]>('SELECT * FROM customers ORDER BY created_at DESC')
  const tiers = await db.all<{ ten: string; nguong_doanh_so: number }[]>(
    'SELECT ten, nguong_doanh_so FROM hang_khach_hang ORDER BY nguong_doanh_so ASC'
  )

  // Thống kê số lần đến và lần đến cuối thực tế từ bảng bills theo số điện thoại (Single Source of Truth)
  // Tự động đồng bộ số lần ghé vào DB để dữ liệu luôn chính xác
  db.run(`
    UPDATE customers
    SET so_lan_ghe = (
      SELECT COUNT(id)
      FROM bills
      WHERE is_deleted = 0 
        AND status = 'da_thanh_toan' 
        AND TRIM(customer_phone) = TRIM(customers.sdt)
    )
    WHERE TRIM(sdt) IN (
      SELECT TRIM(customer_phone) 
      FROM bills 
      WHERE is_deleted = 0 
        AND status = 'da_thanh_toan'
    )
  `).catch(() => {})

  const billStats = await db.all<{
    phone: string
    bill_count: number
    last_visit: string
  }[]>(
    `SELECT 
      TRIM(customer_phone) as phone,
      COUNT(id) as bill_count,
      MAX(substr(COALESCE(thanh_toan_luc, created_at), 1, 10)) as last_visit
     FROM bills
     WHERE is_deleted = 0 
       AND status = 'da_thanh_toan'
       AND TRIM(customer_phone) <> ''
     GROUP BY TRIM(customer_phone)`
  )
  const statsMap = new Map(billStats.map((s) => [s.phone, s]))

  const mapped: Customer[] = rows.map((r) => {
    const cleanPhone = (r.sdt || '').trim()
    const stat = statsMap.get(cleanPhone)

    // Nếu khách có hóa đơn thanh toán trong hệ thống: lấy đúng số hóa đơn thanh toán thực tế
    // Nếu khách chưa có hóa đơn (tạo chay trong danh mục): lấy số lần ghé đã lưu, tôn trọng số 0
    const soLanGhe = stat ? stat.bill_count : Number(r.so_lan_ghe ?? 0)
    const lanDenCuoi = stat?.last_visit || r.lan_den_cuoi || r.ngay_tao || (r.created_at ? r.created_at.split('T')[0] : '')
    const tongChiTieu = Number(r.tong_chi_tieu || 0)

    return {
      id: r.id,
      ho_ten: r.ho_ten,
      sdt: r.sdt,
      sinh_nhat: r.sinh_nhat || '',
      ghi_chu: r.ghi_chu || '',
      tong_chi_tieu: tongChiTieu,
      so_du_the: Number(r.so_du_the || 0),
      hang: tinhHang(tongChiTieu, tiers, r.hang_khach_hang || 'Thành Viên Mới'),
      lan_den_cuoi: lanDenCuoi,
      so_lan_ghe: soLanGhe,
      ngay_tao: r.ngay_tao || (r.created_at ? r.created_at.split('T')[0] : ''),
    }
  })
  return NextResponse.json(mapped)
})

export const POST = withLogging('/api/customers', 'UPDATE_CUSTOMER', async (requestId, request: Request) => {
  const body: unknown = await request.json()
  const parsed = z.array(customerSchema).safeParse(Array.isArray(body) ? body : [body])
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu khách hàng không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  await withTransaction(async (db) => {
    const now = new Date().toISOString()
    for (const c of parsed.data) {
      // Cùng SĐT = cùng khách: dùng lại id cũ để không sinh bản ghi trùng
      const sdt = c.sdt.trim()
      const existing = await db.get<{ id: string }>(
        'SELECT id FROM customers WHERE id = ? OR (sdt = ? AND sdt <> \'\') ORDER BY (id = ?) DESC LIMIT 1',
        [c.id || '', sdt, c.id || '']
      )
      const custId = existing?.id || c.id || `kh-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`

      await db.run(
        `INSERT INTO customers (
          id, ho_ten, sdt, sinh_nhat, ghi_chu, nguon_biet_den, so_lan_ghe,
          tong_chi_tieu, so_du_the, hang_khach_hang, ngay_tao, created_at, lan_den_cuoi
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ho_ten = excluded.ho_ten,
          sdt = excluded.sdt,
          sinh_nhat = excluded.sinh_nhat,
          ghi_chu = excluded.ghi_chu,
          nguon_biet_den = COALESCE(excluded.nguon_biet_den, customers.nguon_biet_den),
          so_lan_ghe = excluded.so_lan_ghe,
          tong_chi_tieu = excluded.tong_chi_tieu,
          so_du_the = excluded.so_du_the,
          hang_khach_hang = excluded.hang_khach_hang,
          lan_den_cuoi = excluded.lan_den_cuoi`,
        [
          custId,
          c.ho_ten.trim() || 'Khách vãng lai',
          sdt,
          c.sinh_nhat || null,
          c.ghi_chu || null,
          c.nguon_biet_den || null,
          c.so_lan_ghe ?? 0,
          c.tong_chi_tieu ?? 0,
          c.so_du_the ?? 0,
          c.hang || 'Đồng',
          c.ngay_tao || now.split('T')[0],
          now,
          c.lan_den_cuoi || now.split('T')[0],
        ]
      )
    }
  })

  return NextResponse.json({ success: true })
})

export const DELETE = withLogging('/api/customers', 'DELETE_CUSTOMER', async (requestId, request: Request) => {
  try {
    // 1. Kiểm tra quyền từ cookie ths_current_user
    const cookieHeader = request.headers.get('cookie') || ''
    let userRole: string | null = null
    const match = cookieHeader.match(/ths_current_user=([^;]+)/)
    if (match) {
      try {
        const parsed = JSON.parse(decodeURIComponent(match[1]))
        userRole = parsed?.vai_tro || null
      } catch {}
    }

    const body = await request.json().catch(() => ({}))
    const roleFromClient = body?.userRole || body?.currentUserRole
    const effectiveRole = userRole || roleFromClient

    if (effectiveRole && effectiveRole !== 'chu_tiem' && effectiveRole !== 'le_tan') {
      return NextResponse.json(
        { error: 'Chỉ Chủ tiệm hoặc Lễ tân mới có quyền xóa khách hàng!' },
        { status: 403 }
      )
    }

    const id = body?.id || new URL(request.url).searchParams.get('id')
    const deleteAll = body?.all === true

    const db = await getDb()

    if (deleteAll) {
      await db.run('DELETE FROM customers')
      return NextResponse.json({ success: true, message: 'Đã xóa toàn bộ danh mục khách hàng' })
    }

    if (!id) {
      return NextResponse.json({ error: 'Thiếu mã khách hàng cần xóa!' }, { status: 400 })
    }

    const existing = await db.get<{ id: string; ho_ten: string }>('SELECT id, ho_ten FROM customers WHERE id = ?', [id])
    if (!existing) {
      return NextResponse.json({ error: 'Không tìm thấy khách hàng!' }, { status: 404 })
    }

    await db.run('DELETE FROM customers WHERE id = ?', [id])
    return NextResponse.json({ success: true, message: `Đã xóa khách hàng ${existing.ho_ten} thành công!` })
  } catch (err: any) {
    console.error('Lỗi xóa khách hàng:', err)
    return NextResponse.json({ error: err.message || 'Lỗi xóa khách hàng' }, { status: 500 })
  }
})

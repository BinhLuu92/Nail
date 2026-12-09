import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const createSchema = z.object({
  ten: z.string().min(1, 'Tên danh mục chi phí không được để trống'),
  ma: z.string().optional(),
  nhom: z.enum(['co_dinh', 'bien_doi', 'van_hanh', 'nhan_su', 'khac']).default('van_hanh'),
  mo_ta: z.string().optional(),
  thu_tu: z.number().int().optional().default(0),
  kich_hoat: z.boolean().optional().default(true),
})

const updateSchema = z.object({
  id: z.string().min(1, 'Mã ID danh mục là bắt buộc'),
  ten: z.string().min(1, 'Tên danh mục chi phí không được để trống').optional(),
  ma: z.string().optional(),
  nhom: z.enum(['co_dinh', 'bien_doi', 'van_hanh', 'nhan_su', 'khac']).optional(),
  mo_ta: z.string().optional(),
  thu_tu: z.number().int().optional(),
  kich_hoat: z.boolean().optional(),
})

function toCode(text: string): string {
  return (
    'CP_' +
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20)
  )
}

// GET: Lấy danh sách danh mục chi phí
export const GET = withLogging('/api/danh-muc/chi-phi', 'GET_EXPENSE_CATEGORIES', async (requestId, request: Request) => {
  const { searchParams } = new URL(request.url)
  const includeInactive = searchParams.get('include_inactive') === 'true' || searchParams.get('all') === 'true'

  const db = await getDb()
  const query = includeInactive
    ? 'SELECT * FROM danh_muc_chi_phi WHERE da_xoa = 0 ORDER BY thu_tu ASC, created_at ASC'
    : 'SELECT * FROM danh_muc_chi_phi WHERE da_xoa = 0 AND kich_hoat = 1 ORDER BY thu_tu ASC, created_at ASC'

  const rows = await db.all<any[]>(query)

  // Thống kê nhanh
  const stats = {
    tong: rows.length,
    kich_hoat: rows.filter((r) => r.kich_hoat === 1).length,
    tam_ngung: rows.filter((r) => r.kich_hoat === 0).length,
  }

  return NextResponse.json({
    success: true,
    data: rows.map((r) => ({
      ...r,
      kich_hoat: Boolean(r.kich_hoat),
    })),
    stats,
  })
})

// POST: Tạo mới danh mục chi phí (Chủ tiệm tự khai báo)
export const POST = withLogging('/api/danh-muc/chi-phi', 'CREATE_EXPENSE_CATEGORY', async (requestId, request: Request) => {
  const body = await request.json()
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { ten, ma, nhom, mo_ta, thu_tu, kich_hoat } = parsed.data
  const id = `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const finalMa = ma?.trim() ? ma.trim().toUpperCase() : toCode(ten)

  await withTransaction(async (db) => {
    // Kiểm tra trùng tên chưa bị xóa
    const existing = await db.get<any>(
      'SELECT id FROM danh_muc_chi_phi WHERE LOWER(ten) = LOWER(?) AND da_xoa = 0',
      [ten.trim()]
    )
    if (existing) {
      throw new Error(`Danh mục chi phí "${ten.trim()}" đã tồn tại!`)
    }

    await db.run(
      `INSERT INTO danh_muc_chi_phi (id, ma, ten, nhom, mo_ta, thu_tu, kich_hoat, da_xoa, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, datetime('now', 'localtime'), datetime('now', 'localtime'))`,
      [id, finalMa, ten.trim(), nhom, mo_ta?.trim() || null, thu_tu || 0, kich_hoat ? 1 : 0]
    )
  })

  return NextResponse.json({
    success: true,
    message: `Đã tạo danh mục chi phí "${ten.trim()}" thành công!`,
    id,
  })
})

// PUT: Cập nhật danh mục chi phí
export const PUT = withLogging('/api/danh-muc/chi-phi', 'UPDATE_EXPENSE_CATEGORY', async (requestId, request: Request) => {
  const body = await request.json()
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { id, ten, ma, nhom, mo_ta, thu_tu, kich_hoat } = parsed.data

  await withTransaction(async (db) => {
    const current = await db.get<any>('SELECT * FROM danh_muc_chi_phi WHERE id = ? AND da_xoa = 0', [id])
    if (!current) {
      throw new Error('Không tìm thấy danh mục chi phí cần cập nhật!')
    }

    if (ten && ten.trim().toLowerCase() !== current.ten.toLowerCase()) {
      const existing = await db.get<any>(
        'SELECT id FROM danh_muc_chi_phi WHERE LOWER(ten) = LOWER(?) AND id != ? AND da_xoa = 0',
        [ten.trim(), id]
      )
      if (existing) {
        throw new Error(`Tên danh mục "${ten.trim()}" đã được sử dụng!`)
      }
    }

    const newTen = ten ? ten.trim() : current.ten
    const newMa = ma !== undefined ? (ma.trim() ? ma.trim().toUpperCase() : toCode(newTen)) : current.ma
    const newNhom = nhom || current.nhom
    const newMoTa = mo_ta !== undefined ? mo_ta.trim() : current.mo_ta
    const newThuTu = thu_tu !== undefined ? thu_tu : current.thu_tu
    const newKichHoat = kich_hoat !== undefined ? (kich_hoat ? 1 : 0) : current.kich_hoat

    await db.run(
      `UPDATE danh_muc_chi_phi
       SET ma = ?, ten = ?, nhom = ?, mo_ta = ?, thu_tu = ?, kich_hoat = ?, updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [newMa, newTen, newNhom, newMoTa, newThuTu, newKichHoat, id]
    )
  })

  return NextResponse.json({
    success: true,
    message: 'Cập nhật danh mục chi phí thành công!',
  })
})

// DELETE: Xóa mềm danh mục chi phí
export const DELETE = withLogging('/api/danh-muc/chi-phi', 'DELETE_EXPENSE_CATEGORY', async (requestId, request: Request) => {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Thiếu mã ID danh mục cần xóa' }, { status: 400 })
  }

  await withTransaction(async (db) => {
    const current = await db.get<any>('SELECT * FROM danh_muc_chi_phi WHERE id = ? AND da_xoa = 0', [id])
    if (!current) {
      throw new Error('Danh mục chi phí không tồn tại hoặc đã bị xóa!')
    }

    // Xóa mềm
    await db.run(
      `UPDATE danh_muc_chi_phi
       SET da_xoa = 1, updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [id]
    )
  })

  return NextResponse.json({
    success: true,
    message: 'Đã xóa danh mục chi phí thành công!',
  })
})


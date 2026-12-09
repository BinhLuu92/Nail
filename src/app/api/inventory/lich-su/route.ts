import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const querySchema = z.object({
  vat_tu_id: z.string().optional(),
  limit: z.preprocess((v) => (v ? Number(v) : 500), z.number().int().min(1).max(5000)),
})

interface PhieuKhoRow {
  id: string
  vat_tu_id: string
  ten_vat_tu: string
  loai: string
  so_luong: number
  nhan_vien_id: string | null
  nhan_vien_ten: string | null
  ly_do: string | null
  created_at: string
}

/** Lịch sử nhập / xuất / điều chỉnh kho (bảng phieu_kho), mới nhất trước */
export const GET = withLogging('/api/inventory/lich-su', 'GET_LICH_SU_KHO', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Tham số không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const { vat_tu_id, limit } = parsed.data

  const db = await getDb()
  const rows = vat_tu_id
    ? await db.all<PhieuKhoRow[]>('SELECT * FROM phieu_kho WHERE vat_tu_id = ? ORDER BY created_at DESC LIMIT ?', [vat_tu_id, limit])
    : await db.all<PhieuKhoRow[]>('SELECT * FROM phieu_kho ORDER BY created_at DESC LIMIT ?', [limit])

  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      vat_tu_id: r.vat_tu_id,
      ten_vat_tu: r.ten_vat_tu,
      loai: r.loai,
      so_luong: Number(r.so_luong),
      nhan_vien_id: r.nhan_vien_id || '',
      nhan_vien_ten: r.nhan_vien_ten || '',
      ly_do: r.ly_do || '',
      created_at: r.created_at,
    }))
  )
})

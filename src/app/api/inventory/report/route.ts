import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'

export const GET = withLogging('/api/inventory/report', 'GET_INVENTORY_REPORT', async (requestId, request: Request) => {
  try {
    const db = await getDb()
    const { searchParams } = new URL(request.url)

    const todayStr = new Date().toISOString().split('T')[0]
    const defaultFrom = new Date(new Date().setDate(1)).toISOString().split('T')[0]

    const fromDate = searchParams.get('from') || defaultFrom
    const toDate = searchParams.get('to') || todayStr
    const filterVatTuId = searchParams.get('vat_tu_id') || ''

    // 1. Lấy danh sách biến thể và vật tư đơn
    let itemsQuery = `
      SELECT 
        v.id AS vat_tu_id,
        v.ten AS ten_vat_tu,
        v.don_vi_tinh,
        v.ma_vat_tu,
        v.nhom_vat_tu,
        v.co_bien_the,
        b.id AS bien_the_id,
        COALESCE(b.ma_sku, v.ma_vat_tu) AS ma_sku,
        COALESCE(b.ten_bien_the, v.ten) AS ten_dong,
        COALESCE(b.dac_tinh_tom_tat, '') AS dac_tinh,
        COALESCE(b.gia_nhap, v.gia_nhap) AS don_gia_nhap,
        COALESCE(b.gia_ban, 0) AS gia_ban,
        COALESCE(b.ton_kho, v.ton_kho) AS ton_hien_tai
      FROM vat_tu v
      LEFT JOIN vat_tu_bien_the b ON b.vat_tu_id = v.id AND b.is_active = 1
    `
    const queryParams: any[] = []
    if (filterVatTuId) {
      itemsQuery += ' WHERE v.id = ?'
      queryParams.push(filterVatTuId)
    }
    itemsQuery += ' ORDER BY v.rowid ASC, b.rowid ASC'

    const rows = await db.all<any[]>(itemsQuery, queryParams)

    // 2. Tính toán Nhập - Xuất - Tồn theo ngày và theo từng đặc tính/biến thể
    const reportData = await Promise.all(
      rows.map(async (row) => {
        const isVariant = Boolean(row.bien_the_id)
        const matchCondition = isVariant
          ? 'bien_the_id = ?'
          : '(bien_the_id IS NULL AND vat_tu_id = ?)'
        const targetId = isVariant ? row.bien_the_id : row.vat_tu_id

        // Tồn đầu kỳ (< fromDate)
        const tonDauRow = await db.get<{ ton: number }>(
          `SELECT COALESCE(SUM(CASE WHEN loai = 'xuat' THEN -so_luong ELSE so_luong END), 0) AS ton
           FROM phieu_kho
           WHERE ${matchCondition} AND DATE(created_at) < ?`,
          [targetId, fromDate]
        )
        const tonDau = Number(tonDauRow?.ton || 0)

        // Biến động trong kỳ (fromDate <= DATE <= toDate)
        const movementRow = await db.get<{
          nhap: number
          xuat: number
          dieu_chinh: number
        }>(
          `SELECT 
             COALESCE(SUM(CASE WHEN loai = 'nhap' THEN so_luong ELSE 0 END), 0) AS nhap,
             COALESCE(SUM(CASE WHEN loai = 'xuat' THEN so_luong ELSE 0 END), 0) AS xuat,
             COALESCE(SUM(CASE WHEN loai = 'dieu_chinh' THEN so_luong ELSE 0 END), 0) AS dieu_chinh
           FROM phieu_kho
           WHERE ${matchCondition} AND DATE(created_at) >= ? AND DATE(created_at) <= ?`,
          [targetId, fromDate, toDate]
        )

        const nhap = Number(movementRow?.nhap || 0)
        const xuat = Number(movementRow?.xuat || 0)
        const dieuChinh = Number(movementRow?.dieu_chinh || 0)
        const tonCuoi = tonDau + nhap - xuat + dieuChinh
        const donGia = Number(row.don_gia_nhap || 0)

        return {
          vat_tu_id: row.vat_tu_id,
          ten_vat_tu: row.ten_vat_tu,
          bien_the_id: row.bien_the_id || null,
          ten_dong: row.ten_dong,
          ma_sku: row.ma_sku || '',
          dac_tinh: row.dac_tinh || '',
          don_vi_tinh: row.don_vi_tinh,
          nhom_vat_tu: row.nhom_vat_tu || '',
          co_bien_the: Boolean(row.co_bien_the),
          don_gia_nhap: donGia,
          ton_dau: tonDau,
          nhap_trong_ky: nhap,
          xuat_trong_ky: xuat,
          dieu_chinh_trong_ky: dieuChinh,
          ton_cuoi: tonCuoi,
          gia_tri_nhap: nhap * donGia,
          gia_tri_xuat: xuat * donGia,
          gia_tri_ton_cuoi: tonCuoi * donGia,
        }
      })
    )

    // 3. Lấy chi tiết các phiếu trong khoảng thời gian để làm audit trail
    let logQuery = `
      SELECT id, vat_tu_id, ten_vat_tu, bien_the_id, ten_bien_the, dac_tinh_tom_tat, loai, so_luong, don_gia, nhan_vien_ten, ly_do, created_at
      FROM phieu_kho
      WHERE DATE(created_at) >= ? AND DATE(created_at) <= ?
    `
    const logParams: any[] = [fromDate, toDate]
    if (filterVatTuId) {
      logQuery += ' AND vat_tu_id = ?'
      logParams.push(filterVatTuId)
    }
    logQuery += ' ORDER BY created_at DESC'

    const movements = await db.all<any[]>(logQuery, logParams)

    // 4. Tổng hợp KPIs
    const tongNhapSL = reportData.reduce((s, r) => s + r.nhap_trong_ky, 0)
    const tongXuatSL = reportData.reduce((s, r) => s + r.xuat_trong_ky, 0)
    const tongGiaTriNhap = reportData.reduce((s, r) => s + r.gia_tri_nhap, 0)
    const tongGiaTriXuat = reportData.reduce((s, r) => s + r.gia_tri_xuat, 0)
    const tongGiaTriTonCuoi = reportData.reduce((s, r) => s + r.gia_tri_ton_cuoi, 0)

    return NextResponse.json({
      filters: { fromDate, toDate, filterVatTuId },
      summary: {
        tong_nhap_sl: tongNhapSL,
        tong_xuat_sl: tongXuatSL,
        tong_gia_tri_nhap: tongGiaTriNhap,
        tong_gia_tri_xuat: tongGiaTriXuat,
        tong_gia_tri_ton_cuoi: tongGiaTriTonCuoi,
      },
      data: reportData,
      movements,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
})

import type { Database } from 'sqlite'

export type LoaiPhieuKho = 'nhap' | 'xuat' | 'dieu_chinh'

export interface PhieuKhoInput {
  vat_tu_id: string
  ten_vat_tu: string
  loai: LoaiPhieuKho
  /** Số lượng có dấu với 'dieu_chinh' (âm = giảm tồn); luôn dương với nhap/xuat */
  so_luong: number
  nhan_vien_id: string | null
  ly_do: string | null
  bien_the_id?: string | null
  ten_bien_the?: string | null
  dac_tinh_tom_tat?: string | null
  don_gia?: number | null
  ma_phieu?: string | null
}

/**
 * Tồn kho = tổng phiếu: nhập (+), xuất (−), điều chỉnh (có dấu).
 * Đây là nguồn đúng; cột vat_tu.ton_kho và vat_tu_bien_the.ton_kho là bản sao để đọc nhanh, luôn được đồng bộ lại sau mỗi phiếu.
 */
export const SQL_TON_KHO = `COALESCE(SUM(CASE WHEN loai = 'xuat' THEN -so_luong ELSE so_luong END), 0)`

export async function tinhTonKho(db: Database, vatTuId: string): Promise<number> {
  const row = await db.get<{ ton: number }>(`SELECT ${SQL_TON_KHO} AS ton FROM phieu_kho WHERE vat_tu_id = ?`, [vatTuId])
  return Number(row?.ton || 0)
}

export async function tinhTonKhoBienThe(db: Database, bienTheId: string): Promise<number> {
  const row = await db.get<{ ton: number }>(`SELECT ${SQL_TON_KHO} AS ton FROM phieu_kho WHERE bien_the_id = ?`, [bienTheId])
  return Number(row?.ton || 0)
}

/** Tính lại tồn từ phiếu và ghi vào cột vat_tu.ton_kho. Trả tồn mới. */
export async function dongBoTonKho(db: Database, vatTuId: string): Promise<number> {
  const ton = await tinhTonKho(db, vatTuId)
  await db.run('UPDATE vat_tu SET ton_kho = ? WHERE id = ?', [ton, vatTuId])
  return ton
}

/** Tính lại tồn biến thể và đồng bộ ngược lên vật tư cha */
export async function dongBoTonKhoBienThe(db: Database, bienTheId: string): Promise<{ tonBienThe: number; tonCha: number }> {
  const bt = await db.get<{ vat_tu_id: string }>('SELECT vat_tu_id FROM vat_tu_bien_the WHERE id = ?', [bienTheId])
  const tonBienThe = await tinhTonKhoBienThe(db, bienTheId)
  await db.run('UPDATE vat_tu_bien_the SET ton_kho = ? WHERE id = ?', [tonBienThe, bienTheId])

  let tonCha = 0
  if (bt?.vat_tu_id) {
    const row = await db.get<{ sum_ton: number }>('SELECT COALESCE(SUM(ton_kho), 0) AS sum_ton FROM vat_tu_bien_the WHERE vat_tu_id = ?', [bt.vat_tu_id])
    tonCha = Number(row?.sum_ton || 0)
    await db.run('UPDATE vat_tu SET ton_kho = ? WHERE id = ?', [tonCha, bt.vat_tu_id])
  }
  return { tonBienThe, tonCha }
}

/**
 * Vật tư có tồn nhưng chưa có phiếu (dữ liệu cũ / seed) → tạo 1 phiếu điều chỉnh "Số dư đầu kỳ"
 * để tổng phiếu khớp với tồn hiện tại. Chạy lúc khởi động, an toàn khi chạy lại nhiều lần.
 */
export async function dongBoSoDuDauKy(db: Database): Promise<number> {
  const lech = await db.all<{ id: string; ten: string; ton_kho: number; tong_phieu: number }[]>(
    `SELECT v.id, v.ten, v.ton_kho, COALESCE(p.tong, 0) AS tong_phieu
     FROM vat_tu v
     LEFT JOIN (SELECT vat_tu_id, ${SQL_TON_KHO} AS tong FROM phieu_kho GROUP BY vat_tu_id) p ON p.vat_tu_id = v.id
     WHERE v.ton_kho <> COALESCE(p.tong, 0)`
  )
  for (const v of lech) {
    await ghiPhieuKho(db, {
      vat_tu_id: v.id,
      ten_vat_tu: v.ten,
      loai: 'dieu_chinh',
      so_luong: Number(v.ton_kho) - Number(v.tong_phieu),
      nhan_vien_id: null,
      ly_do: 'Số dư đầu kỳ (đồng bộ tồn kho với phiếu)',
    })
  }
  return lech.length
}

/** Ghi 1 dòng lịch sử nhập/xuất/điều chỉnh vào phieu_kho. Trả id phiếu. */
export async function ghiPhieuKho(db: Database, input: PhieuKhoInput): Promise<string> {
  const id = `pk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
  let nhanVienTen: string | null = null
  if (input.nhan_vien_id) {
    const nv = await db.get<{ ho_ten: string }>('SELECT ho_ten FROM nhan_vien WHERE id = ?', [input.nhan_vien_id])
    nhanVienTen = nv?.ho_ten || null
  }

  await db.run(
    `INSERT INTO phieu_kho (id, vat_tu_id, ten_vat_tu, loai, so_luong, nhan_vien_id, nhan_vien_ten, ly_do, created_at, bien_the_id, ten_bien_the, dac_tinh_tom_tat, don_gia, ma_phieu)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.vat_tu_id,
      input.ten_vat_tu,
      input.loai,
      input.so_luong,
      input.nhan_vien_id,
      nhanVienTen,
      input.ly_do,
      new Date().toISOString(),
      input.bien_the_id || null,
      input.ten_bien_the || null,
      input.dac_tinh_tom_tat || null,
      input.don_gia || 0,
      input.ma_phieu || null,
    ]
  )
  return id
}

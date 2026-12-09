import { describe, it, expect, beforeEach } from 'vitest'
import { getDb, withTransaction } from '@/lib/db'
import { dungSoQuyCa, getSuggestTonDau } from '@/lib/so-quy'

describe('Sổ Quỹ Ca & Tính Tồn Két (src/lib/so-quy.ts)', () => {
  let db: any

  beforeEach(async () => {
    db = await getDb()
    // Clean tables for predictable test runs
    await db.exec('DELETE FROM ca_lam_viec;')
    await db.exec('DELETE FROM phieu_thu_chi;')
    await db.exec('DELETE FROM bills WHERE id LIKE "test-%";')
  })

  it('Gợi ý tồn đầu ca lấy theo tiền để lại của ca đóng gần nhất', async () => {
    // Single closed shift
    await db.run(
      `INSERT INTO ca_lam_viec (id, ngay, ten_ca, nhan_vien_mo_ca, ton_dau, ton_cuoi, tien_de_lai, trang_thai, mo_ca_luc, dong_ca_luc)
       VALUES ('ca-prev', '2026-10-04', 'Ca sáng', 'Lê Ngọc Ánh', 500000, 1200000, 500000, 'da_dong', '2026-10-04T08:00:00Z', '2026-10-04T12:00:00Z')`
    )

    const suggest = await getSuggestTonDau(db)
    expect(suggest).toBe(500000)
  })

  it('Tính đúng sổ quỹ ca với bill tiền mặt, chuyển khoản, phiếu thu và phiếu chi', async () => {
    const moCaLuc = '2026-10-04T08:00:00.000Z'
    await db.run(
      `INSERT INTO ca_lam_viec (id, ngay, ten_ca, nhan_vien_mo_ca, ton_dau, trang_thai, mo_ca_luc)
       VALUES ('ca-test-1', '2026-10-04', 'Ca sáng', 'Lê Ngọc Ánh', 500000, 'dang_mo', ?)`
      , [moCaLuc]
    )

    // Bill 1: 350.000đ tiền mặt
    await db.run(
      `INSERT INTO bills (id, customer_name, customer_phone, groups_json, discount_amount, discount_type, use_deposit, status, created_at, updated_at, created_by, ca_id, payments_json, thanh_toan_luc)
       VALUES ('test-b1', 'Chị Hoa', '0912345678', '[]', 0, 'VND', 0, 'da_thanh_toan', '2026-10-04T09:00:00Z', '2026-10-04T09:00:00Z', 'Lễ tân', 'ca-test-1', '[{"phuong_thuc":"tien_mat","so_tien":350000}]', '2026-10-04T09:00:00Z')`
    )

    // Bill 2: 200.000đ chuyển khoản
    await db.run(
      `INSERT INTO bills (id, customer_name, customer_phone, groups_json, discount_amount, discount_type, use_deposit, status, created_at, updated_at, created_by, ca_id, payments_json, thanh_toan_luc)
       VALUES ('test-b2', 'Anh Minh', '0987654321', '[]', 0, 'VND', 0, 'da_thanh_toan', '2026-10-04T09:30:00Z', '2026-10-04T09:30:00Z', 'Lễ tân', 'ca-test-1', '[{"phuong_thuc":"chuyen_khoan","so_tien":200000}]', '2026-10-04T09:30:00Z')`
    )

    // Bill 3: 150.000đ quẹt thẻ POS
    await db.run(
      `INSERT INTO bills (id, customer_name, customer_phone, groups_json, discount_amount, discount_type, use_deposit, status, created_at, updated_at, created_by, ca_id, payments_json, thanh_toan_luc)
       VALUES ('test-b3', 'Chị Lan', '0933333333', '[]', 0, 'VND', 0, 'da_thanh_toan', '2026-10-04T09:45:00Z', '2026-10-04T09:45:00Z', 'Lễ tân', 'ca-test-1', '[{"phuong_thuc":"the","so_tien":150000}]', '2026-10-04T09:45:00Z')`
    )

    // Phiếu chi: Mua vật tư -85.000đ
    await db.run(
      `INSERT INTO phieu_thu_chi (id, ca_id, loai, so_tien, ly_do, nguoi_tao, created_at, trang_thai)
       VALUES ('phieu-1', 'ca-test-1', 'chi', 85000, 'Mua bông tẩy trang', 'Lê Ngọc Ánh', '2026-10-04T10:00:00Z', 'hieu_luc')`
    )

    // Phiếu chi bị hủy (không tính vào tồn): -50.000đ
    await db.run(
      `INSERT INTO phieu_thu_chi (id, ca_id, loai, so_tien, ly_do, nguoi_tao, created_at, trang_thai)
       VALUES ('phieu-2', 'ca-test-1', 'chi', 50000, 'Nhập nhầm số tiền', 'Lê Ngọc Ánh', '2026-10-04T10:30:00Z', 'da_huy')`
    )

    const res = await dungSoQuyCa(db, 'ca-test-1')

    expect(res.ca.ton_dau).toBe(500000)
    expect(res.tong_thu_tien_mat).toBe(350000)
    expect(res.tong_chi_tien_mat).toBe(85000)
    expect(res.tong_chuyen_khoan).toBe(200000)
    expect(res.tong_quet_the).toBe(150000)
    expect(res.so_bill).toBe(3)

    // Tồn lý thuyết = 500.000 + 350.000 - 85.000 = 765.000đ
    expect(res.ton_ly_thuyet).toBe(765000)

    // Phiếu bị hủy vẫn nằm trong danh sách bút toán (có cờ is_cancelled) nhưng không trừ tiền
    const cancelledItem = res.but_toan.find((i) => i.ref_id === 'phieu-2')
    expect(cancelledItem).toBeDefined()
    expect(cancelledItem?.is_cancelled).toBe(true)
    expect(cancelledItem?.cash_amount).toBe(0)
  })
})

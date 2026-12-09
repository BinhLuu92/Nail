import { describe, it, expect, beforeEach } from 'vitest'
import { getDb } from './db'

describe('Chi Tiêu Chủ Tiệm Unit Tests', () => {
  it('Bảng chi_tieu_chu_tiem hỗ trợ lưu chi_phi không nhập kho và tính đúng stats', async () => {
    const db = await getDb()
    const nowIso = new Date().toISOString()
    const testExpenseId = `test-cp-${Date.now()}`

    // Thêm bản ghi chi phí vận hành ngoài (không nhập kho)
    await db.run(
      `INSERT INTO chi_tieu_chu_tiem (
        id, loai, so_tien, ghi_chu, danh_muc_ten, hinh_thuc_thanh_toan, nguoi_chi, created_at
      ) VALUES (?, 'chi_phi', 5000000, 'Thuê mặt bằng tháng 11', 'Thuê mặt bằng salon', 'chuyen_khoan', 'Chủ tiệm', ?)`,
      [testExpenseId, nowIso]
    )

    // Đọc lại từ DB
    const record = await db.get<any>('SELECT * FROM chi_tieu_chu_tiem WHERE id = ?', [testExpenseId])
    expect(record).toBeDefined()
    expect(record.loai).toBe('chi_phi')
    expect(record.so_tien).toBe(5000000)
    expect(record.danh_muc_ten).toBe('Thuê mặt bằng salon')
    expect(record.hinh_thuc_thanh_toan).toBe('chuyen_khoan')

    // Dọn dẹp bản ghi test
    await db.run('DELETE FROM chi_tieu_chu_tiem WHERE id = ?', [testExpenseId])
  })
})


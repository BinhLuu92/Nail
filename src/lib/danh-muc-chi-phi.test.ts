import { describe, it, expect, beforeEach } from 'vitest'
import { getDb, withTransaction } from './db'

describe('Danh Mục Chi Phí Salon - Tự Khai Báo', () => {
  beforeEach(async () => {
    const db = await getDb()
    await db.exec(`
      DELETE FROM danh_muc_chi_phi WHERE id LIKE 'test-cp-%';
    `)
  })

  it('1. Cho phép Chủ tiệm tự khai báo danh mục chi phí mới', async () => {
    const db = await getDb()
    const testId = `test-cp-1`
    const testTen = `Chi phí test phòng chụp ảnh`
    const testMa = `CP_PHOTO_TEST`

    await db.run(
      `INSERT INTO danh_muc_chi_phi (id, ma, ten, nhom, mo_ta, thu_tu, kich_hoat, da_xoa)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [testId, testMa, testTen, 'bien_doi', 'Mô tả test', 99, 1]
    )

    const row = await db.get<any>('SELECT * FROM danh_muc_chi_phi WHERE id = ?', [testId])
    expect(row).toBeDefined()
    expect(row.ten).toBe(testTen)
    expect(row.ma).toBe(testMa)
    expect(row.nhom).toBe('bien_doi')
    expect(row.kich_hoat).toBe(1)
    expect(row.da_xoa).toBe(0)
  })

  it('2. Cho phép cập nhật thông tin và bật/tắt kích hoạt', async () => {
    const db = await getDb()
    const testId = `test-cp-2`

    await db.run(
      `INSERT INTO danh_muc_chi_phi (id, ma, ten, nhom, mo_ta, thu_tu, kich_hoat, da_xoa)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [testId, 'CP_TEST_2', 'Danh mục cũ', 'van_hanh', 'Mô tả cũ', 1, 1]
    )

    // Cập nhật tên và tạm ngưng (kich_hoat = 0)
    await db.run(
      `UPDATE danh_muc_chi_phi
       SET ten = ?, nhom = ?, kich_hoat = ?
       WHERE id = ?`,
      ['Danh mục mới đã đổi tên', 'nhan_su', 0, testId]
    )

    const updated = await db.get<any>('SELECT * FROM danh_muc_chi_phi WHERE id = ?', [testId])
    expect(updated.ten).toBe('Danh mục mới đã đổi tên')
    expect(updated.nhom).toBe('nhan_su')
    expect(updated.kich_hoat).toBe(0)
  })

  it('3. Xóa mềm danh mục chi phí (da_xoa = 1)', async () => {
    const db = await getDb()
    const testId = `test-cp-3`

    await db.run(
      `INSERT INTO danh_muc_chi_phi (id, ma, ten, nhom, mo_ta, thu_tu, kich_hoat, da_xoa)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [testId, 'CP_TEST_3', 'Danh mục cần xóa', 'khac', '', 2, 1]
    )

    // Xóa mềm
    await db.run('UPDATE danh_muc_chi_phi SET da_xoa = 1 WHERE id = ?', [testId])

    const activeRows = await db.all<any[]>('SELECT * FROM danh_muc_chi_phi WHERE id = ? AND da_xoa = 0', [testId])
    expect(activeRows.length).toBe(0)

    const raw = await db.get<any>('SELECT da_xoa FROM danh_muc_chi_phi WHERE id = ?', [testId])
    expect(raw.da_xoa).toBe(1)
  })

  it('4. Khởi tạo sẵn danh mục mặc định chuẩn salon khi database rỗng', async () => {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM danh_muc_chi_phi WHERE da_xoa = 0')
    expect(rows.length).toBeGreaterThanOrEqual(10)

    const hasMatBang = rows.some((r) => r.ten.includes('Thuê mặt bằng'))
    const hasMarketing = rows.some((r) => r.ten.includes('Marketing'))
    expect(hasMatBang).toBe(true)
    expect(hasMarketing).toBe(true)
  })
})


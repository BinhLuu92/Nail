import { getDb } from '../src/lib/db'

async function clearAllBillImages() {
  console.log('🔄 Đang xóa dữ liệu ảnh hóa đơn trong SQLite Database...')
  try {
    const db = await getDb()

    // 1. Xóa tất cả các bản ghi trong bảng bill_hinh_anh
    const resHinhAnh = await db.run('DELETE FROM bill_hinh_anh;')
    console.log(`✔ Đã xóa ${resHinhAnh.changes || 0} bản ghi ảnh từ bảng bill_hinh_anh`)

    // 2. Đặt images_json về '[]' trong bảng bills
    const resBills = await db.run("UPDATE bills SET images_json = '[]';")
    console.log(`✔ Đã cập nhật reset images_json cho ${resBills.changes || 0} bản ghi trong bảng bills`)

    console.log('✅ Đã xóa hoàn tất toàn bộ data ảnh trong phần bill trên database local!')
  } catch (err) {
    console.error('❌ Lỗi khi xóa data ảnh:', err)
  }
}

clearAllBillImages().then(() => process.exit(0))

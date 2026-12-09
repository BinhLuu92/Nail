import type { Database } from 'sqlite'

/** bill_hinh_anh là nguồn chính; cột bills.images_json chỉ là bản sao để đọc nhanh */
export async function syncBillImagesJson(db: Database, billId: string): Promise<string[]> {
  const rows = await db.all<{ storage_path: string }[]>(
    'SELECT storage_path FROM bill_hinh_anh WHERE bill_id = ? ORDER BY thu_tu ASC, created_at ASC',
    [billId]
  )
  const urls = rows.map((r) => r.storage_path)
  await db.run('UPDATE bills SET images_json = ? WHERE id = ?', [JSON.stringify(urls), billId])
  return urls
}

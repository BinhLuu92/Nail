import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { dungSoQuyCa } from '@/lib/so-quy'
import { NextResponse } from 'next/server'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const GET = withLogging('/api/ca/[id]/tom-tat', 'GET_SHIFT_SUMMARY', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID ca không hợp lệ' }, { status: 400 })
  }

  const db = await getDb()
  const ca = await db.get<any>('SELECT * FROM ca_lam_viec WHERE id = ?', [id])
  if (!ca) {
    return NextResponse.json({ error: 'Không tìm thấy ca làm việc' }, { status: 404 })
  }

  const soQuy = await dungSoQuyCa(db, id)

  // Fetch unpaid bills (in progress or pending payment) created/assigned in this shift
  const unfinishedBills = await db.all<any[]>(
    `SELECT id, customer_name, status, created_at FROM bills 
     WHERE (ca_id = ? OR (ca_id IS NULL AND created_at >= ?))
       AND is_deleted = 0 
       AND status IN ('dang_thuc_hien', 'cho_thanh_toan')`,
    [id, ca.mo_ca_luc]
  )

  // Check bills without images
  const billsMissingImages = await db.all<any[]>(
    `SELECT b.id, b.customer_name FROM bills b
     LEFT JOIN bill_hinh_anh img ON b.id = img.bill_id
     WHERE (b.ca_id = ? OR (b.ca_id IS NULL AND b.created_at >= ?))
       AND b.is_deleted = 0 
       AND b.status = 'da_thanh_toan'
     GROUP BY b.id
     HAVING COUNT(img.id) = 0`,
    [id, ca.mo_ca_luc]
  )

  const warnings: string[] = []
  if (unfinishedBills.length > 0) {
    warnings.push(`Còn ${unfinishedBills.length} hóa đơn chưa thanh toán (đang phục vụ / chờ thanh toán). Các hóa đơn này sẽ tiếp tục phục vụ ở ca sau.`)
  }
  if (billsMissingImages.length > 0) {
    warnings.push(`Có ${billsMissingImages.length} hóa đơn đã thanh toán chưa có hình ảnh đính kèm.`)
  }

  return NextResponse.json({
    ca: soQuy.ca,
    so_quy: soQuy,
    warnings,
    unfinished_bills: unfinishedBills,
    bills_missing_images: billsMissingImages,
  })
})

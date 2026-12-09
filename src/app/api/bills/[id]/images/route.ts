import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getDb, withTransaction } from '@/lib/db'
import { syncBillImagesJson } from '@/lib/bill-images'
import fs from 'fs'
import path from 'path'

export interface BillImageRecord {
  id: string
  bill_id: string
  nhan_vien_id?: string | null
  storage_path: string
  public_url: string
  thu_tu: number
  ghi_chu?: string | null
  created_at: string
}

interface BillImageRow {
  id: string
  bill_id: string
  nhan_vien_id: string | null
  storage_path: string
  thu_tu: number
  ghi_chu: string | null
  created_at: string
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGES_PER_BILL = 5

const deleteBodySchema = z.object({
  image_id: z.string().optional(),
  target_url: z.string().optional(),
  clear_all: z.boolean().optional(),
})

// JPEG: FF D8 FF, PNG: 89 50 4E 47, WebP: 52 49 46 46 ... 57 45 42 50
function detectMimeType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'image/jpeg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return 'image/png'
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) return 'image/webp'
  return null
}

function extractBillId(request: Request): string {
  const url = new URL(request.url)
  const segments = url.pathname.split('/')
  const imagesIdx = segments.indexOf('images')
  return imagesIdx > 0 ? decodeURIComponent(segments[imagesIdx - 1]) : ''
}

function toRecord(img: BillImageRow): BillImageRecord {
  return {
    id: img.id,
    bill_id: img.bill_id,
    nhan_vien_id: img.nhan_vien_id,
    storage_path: img.storage_path,
    public_url: img.storage_path,
    thu_tu: Number(img.thu_tu || 0),
    ghi_chu: img.ghi_chu,
    created_at: img.created_at,
  }
}

/** Xóa file ảnh local (chỉ file nằm trong public/uploads) */
function removeLocalFile(storagePath: string) {
  if (!storagePath.startsWith('/uploads/')) return
  const uploadsRoot = path.join(process.cwd(), 'public', 'uploads')
  const fullPath = path.join(process.cwd(), 'public', storagePath)
  if (!fullPath.startsWith(uploadsRoot)) return
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath)
    } catch {}
  }
}

export const GET = withLogging('/api/bills/[id]/images', 'GET_BILL_IMAGES', async (requestId, request: Request) => {
  const billId = extractBillId(request)
  if (!billId) {
    return NextResponse.json({ error: 'Mã hóa đơn không hợp lệ' }, { status: 400 })
  }

  const db = await getDb()
  const rows = await db.all<BillImageRow[]>(
    'SELECT * FROM bill_hinh_anh WHERE bill_id = ? ORDER BY thu_tu ASC, created_at ASC LIMIT ?',
    [billId, MAX_IMAGES_PER_BILL]
  )
  return NextResponse.json({ images: rows.map(toRecord) })
})

export const POST = withLogging('/api/bills/[id]/images', 'POST_BILL_IMAGE', async (requestId, request: Request) => {
  const billId = extractBillId(request)
  if (!billId || billId.includes('/') || billId.includes('\\') || billId.includes('..')) {
    return NextResponse.json({ error: 'Mã hóa đơn không hợp lệ' }, { status: 400 })
  }

  const formData = await request.formData()
  const file = formData.get('file')
  const nhanVienIdRaw = formData.get('nhan_vien_id')
  const ghiChuRaw = formData.get('ghi_chu')
  const thuTuRaw = formData.get('thu_tu')
  const nhan_vien_id = typeof nhanVienIdRaw === 'string' && nhanVienIdRaw ? nhanVienIdRaw : null
  const ghi_chu = typeof ghiChuRaw === 'string' && ghiChuRaw ? ghiChuRaw : null
  const thu_tu = typeof thuTuRaw === 'string' ? parseInt(thuTuRaw, 10) || 0 : 0

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Không tìm thấy file ảnh' }, { status: 400 })
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: `File quá lớn. Tối đa ${MAX_FILE_SIZE / 1024 / 1024}MB` }, { status: 400 })
  }

  // Validate MIME type from magic bytes
  const buffer = Buffer.from(await file.arrayBuffer())
  const detectedMime = detectMimeType(buffer)
  if (!detectedMime || !ALLOWED_MIME_TYPES.includes(detectedMime)) {
    return NextResponse.json({ error: 'Định dạng file không hợp lệ. Chỉ chấp nhận JPEG, PNG, WebP' }, { status: 400 })
  }

  const extMap: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
  const fileExt = extMap[detectedMime] || 'jpg'
  const fileUuid = crypto.randomUUID()
  const newId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const publicUrl = `/uploads/${billId}/${fileUuid}.${fileExt}`

  const result = await withTransaction(async (db) => {
    const countRow = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM bill_hinh_anh WHERE bill_id = ?', [billId])
    const existingCount = countRow?.count || 0
    if (existingCount >= MAX_IMAGES_PER_BILL) {
      return { status: 409, existing: existingCount }
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', billId)
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true })
    }
    fs.writeFileSync(path.join(uploadDir, `${fileUuid}.${fileExt}`), buffer)

    await db.run(
      `INSERT INTO bill_hinh_anh (id, bill_id, nhan_vien_id, storage_path, thu_tu, ghi_chu, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [newId, billId, nhan_vien_id, publicUrl, thu_tu, ghi_chu, createdAt]
    )
    await syncBillImagesJson(db, billId)
    return { status: 200, existing: existingCount }
  })

  if (result.status === 409) {
    return NextResponse.json(
      { error: `Hóa đơn đã có đủ ${MAX_IMAGES_PER_BILL} ảnh`, existing: result.existing },
      { status: 409 }
    )
  }

  const insertedRecord: BillImageRecord = {
    id: newId,
    bill_id: billId,
    nhan_vien_id,
    storage_path: publicUrl,
    public_url: publicUrl,
    thu_tu,
    ghi_chu,
    created_at: createdAt,
  }
  return NextResponse.json({ image: insertedRecord })
})

export const DELETE = withLogging('/api/bills/[id]/images', 'DELETE_BILL_IMAGE', async (requestId, request: Request) => {
  const billId = extractBillId(request)
  if (!billId) {
    return NextResponse.json({ error: 'Mã hóa đơn không hợp lệ' }, { status: 400 })
  }

  const parsed = deleteBodySchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const { image_id, target_url, clear_all } = parsed.data

  await withTransaction(async (db) => {
    let rows: { id: string; storage_path: string }[] = []
    if (clear_all) {
      rows = await db.all('SELECT id, storage_path FROM bill_hinh_anh WHERE bill_id = ?', [billId])
    } else if (image_id || target_url) {
      // Trang bill gửi URL ảnh trong image_id → chấp nhận cả id lẫn đường dẫn
      rows = await db.all(
        'SELECT id, storage_path FROM bill_hinh_anh WHERE bill_id = ? AND (id = ? OR storage_path = ? OR storage_path = ?)',
        [billId, image_id || '', image_id || '', target_url || '']
      )
    }

    for (const r of rows) {
      removeLocalFile(r.storage_path)
      await db.run('DELETE FROM bill_hinh_anh WHERE id = ?', [r.id])
    }
    await syncBillImagesJson(db, billId)
  })

  return NextResponse.json({ success: true, message: 'Đã xóa ảnh thành công' })
})

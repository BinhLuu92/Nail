import { NextResponse } from 'next/server'
import { withLogging } from '@/lib/logger'
import fs from 'fs'
import path from 'path'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp'])

function normalizeImageExtension(rawExt: string): string | null {
  const clean = rawExt.toLowerCase().trim()
  if (!ALLOWED_IMAGE_EXTS.has(clean)) return null
  return clean === 'jpeg' ? 'jpg' : clean
}

export const POST = withLogging('/api/cham-cong/upload-anh', 'UPLOAD_CHAM_CONG_ANH', async (requestId, request: Request) => {
  try {
    const contentType = request.headers.get('content-type') || ''
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'cham-cong')

    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true })
    }

    let fileBuffer: Buffer | null = null
    let extension = 'jpg'
    let nhanVienId = 'unknown'
    let type = 'check_in'

    if (contentType.includes('application/json')) {
      const body = await request.json()
      nhanVienId = (body.nhan_vien_id || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '')
      type = body.type === 'check_out' ? 'check_out' : 'check_in'

      const rawBase64 = body.image || body.imageBase64
      if (!rawBase64 || typeof rawBase64 !== 'string') {
        return NextResponse.json({ error: 'Không tìm thấy dữ liệu ảnh' }, { status: 400 })
      }

      const matches = rawBase64.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/)
      if (matches) {
        const normalizedExt = normalizeImageExtension(matches[1])
        if (!normalizedExt) {
          return NextResponse.json({ error: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WEBP)' }, { status: 400 })
        }
        extension = normalizedExt
        fileBuffer = Buffer.from(matches[2], 'base64')
      } else {
        fileBuffer = Buffer.from(rawBase64, 'base64')
      }
    } else {
      const formData = await request.formData()
      const file = formData.get('file')
      const nvIdRaw = formData.get('nhan_vien_id')
      const typeRaw = formData.get('type')

      if (typeof nvIdRaw === 'string') {
        nhanVienId = nvIdRaw.replace(/[^a-zA-Z0-9_-]/g, '')
      }
      if (typeof typeRaw === 'string' && typeRaw === 'check_out') {
        type = 'check_out'
      }

      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Vui lòng chọn hoặc chụp ảnh' }, { status: 400 })
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: 'File ảnh quá lớn (tối đa 10MB)' }, { status: 400 })
      }

      const bytes = await file.arrayBuffer()
      fileBuffer = Buffer.from(bytes)

      const origExt = path.extname(file.name).toLowerCase().replace('.', '')
      const normalizedExt = normalizeImageExtension(origExt)
      if (normalizedExt) {
        extension = normalizedExt
      }
    }

    if (!fileBuffer || fileBuffer.length === 0) {
      return NextResponse.json({ error: 'Dữ liệu file ảnh rỗng' }, { status: 400 })
    }

    if (fileBuffer.length > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File ảnh quá lớn (tối đa 10MB)' }, { status: 400 })
    }

    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 7)
    const fileName = `${type}_${nhanVienId}_${timestamp}_${randomStr}.${extension}`
    const fullPath = path.join(uploadsDir, fileName)

    fs.writeFileSync(fullPath, fileBuffer)

    const publicUrl = `/uploads/cham-cong/${fileName}`
    return NextResponse.json({ success: true, url: publicUrl })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi khi tải ảnh chấm công'
    return NextResponse.json({ error: message }, { status: 500 })
  }
})


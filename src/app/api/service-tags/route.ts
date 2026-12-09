import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'

export interface ServiceTag {
  id: string
  name: string
  color?: string | null
  thu_tu: number
  created_at: string
}

// 1. GET: Lấy danh sách tags phân loại dịch vụ & sản phẩm
export const GET = withLogging('/api/service-tags', 'GET_SERVICE_TAGS', async () => {
  const db = await getDb()
  const tags = await db.all<ServiceTag[]>(
    'SELECT id, name, color, thu_tu, created_at FROM service_tags ORDER BY thu_tu ASC, rowid ASC'
  )
  return NextResponse.json(tags || [])
})

// 2. POST: Tạo tag phân loại mới
export const POST = withLogging('/api/service-tags', 'CREATE_SERVICE_TAG', async (requestId, request: Request) => {
  try {
    const body = await request.json().catch(() => ({}))
    const rawName = String(body.name || '').trim().replace(/^#/, '')
    const color = body.color ? String(body.color).trim() : null

    if (!rawName) {
      return NextResponse.json({ error: 'Tên tag không được để trống!' }, { status: 400 })
    }

    const db = await getDb()

    // Kiểm tra trùng lặp (không phân biệt chữ hoa/thường)
    const existing = await db.get<any>(
      'SELECT id, name FROM service_tags WHERE LOWER(name) = ? LIMIT 1',
      [rawName.toLowerCase()]
    )
    if (existing) {
      return NextResponse.json({ error: `Tag "#${existing.name}" đã tồn tại trên hệ thống!` }, { status: 400 })
    }

    // Lấy thứ tự lớn nhất hiện tại
    const maxRow = await db.get<{ max_thu_tu: number }>('SELECT MAX(thu_tu) as max_thu_tu FROM service_tags')
    const nextOrder = (maxRow?.max_thu_tu || 0) + 1
    const newId = `tag-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const nowIso = new Date().toISOString()

    await db.run(
      'INSERT INTO service_tags (id, name, color, thu_tu, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId, rawName, color, nextOrder, nowIso]
    )

    const createdTag: ServiceTag = {
      id: newId,
      name: rawName,
      color,
      thu_tu: nextOrder,
      created_at: nowIso,
    }

    return NextResponse.json({ success: true, tag: createdTag })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi tạo tag mới' }, { status: 500 })
  }
})

// 3. PUT: Sửa thông tin tag và tự động đồng bộ sang tất cả dịch vụ đang gắn tag đó
export const PUT = withLogging('/api/service-tags', 'UPDATE_SERVICE_TAG', async (requestId, request: Request) => {
  try {
    const body = await request.json().catch(() => ({}))
    const id = String(body.id || '').trim()
    const rawName = String(body.name || '').trim().replace(/^#/, '')
    const color = body.color !== undefined ? (body.color ? String(body.color).trim() : null) : undefined
    const thuTu = body.thu_tu !== undefined ? Number(body.thu_tu) : undefined

    if (!id) {
      return NextResponse.json({ error: 'ID tag không hợp lệ' }, { status: 400 })
    }
    if (!rawName) {
      return NextResponse.json({ error: 'Tên tag không được để trống!' }, { status: 400 })
    }

    const db = await getDb()
    const current = await db.get<ServiceTag>('SELECT * FROM service_tags WHERE id = ?', [id])
    if (!current) {
      return NextResponse.json({ error: 'Không tìm thấy tag cần sửa!' }, { status: 404 })
    }

    // Kiểm tra nếu đổi tên trùng với tag khác
    const duplicate = await db.get<any>(
      'SELECT id, name FROM service_tags WHERE LOWER(name) = ? AND id != ? LIMIT 1',
      [rawName.toLowerCase(), id]
    )
    if (duplicate) {
      return NextResponse.json({ error: `Tên tag "#${duplicate.name}" đã trùng với tag khác!` }, { status: 400 })
    }

    const oldName = current.name
    const newColor = color !== undefined ? color : current.color
    const newOrder = thuTu !== undefined ? thuTu : current.thu_tu

    await db.run(
      'UPDATE service_tags SET name = ?, color = ?, thu_tu = ? WHERE id = ?',
      [rawName, newColor, newOrder, id]
    )

    // Nếu đổi tên: Tự động cập nhật tên tag trong cột tags của các dịch vụ đang dùng tag cũ
    if (oldName !== rawName) {
      const matchServices = await db.all<{ id: string; tags: string }[]>(
        "SELECT id, tags FROM dich_vu WHERE tags LIKE ? AND da_xoa = 0",
        [`%${oldName}%`]
      )
      for (const s of matchServices) {
        try {
          let list: string[] = JSON.parse(s.tags)
          if (Array.isArray(list) && list.includes(oldName)) {
            list = list.map((t) => (t === oldName ? rawName : t))
            await db.run('UPDATE dich_vu SET tags = ? WHERE id = ?', [JSON.stringify(list), s.id])
          }
        } catch {}
      }
    }

    return NextResponse.json({
      success: true,
      tag: {
        id,
        name: rawName,
        color: newColor,
        thu_tu: newOrder,
        created_at: current.created_at,
      },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi cập nhật tag' }, { status: 500 })
  }
})

// 4. DELETE: Xóa tag và tự động gỡ tag khỏi tất cả dịch vụ
export const DELETE = withLogging('/api/service-tags', 'DELETE_SERVICE_TAG', async (requestId, request: Request) => {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Vui lòng cung cấp ID tag cần xóa!' }, { status: 400 })
    }

    const db = await getDb()
    const targetTag = await db.get<ServiceTag>('SELECT * FROM service_tags WHERE id = ?', [id])
    if (!targetTag) {
      return NextResponse.json({ error: 'Không tìm thấy tag cần xóa!' }, { status: 404 })
    }

    const tagName = targetTag.name

    // Xóa khỏi bảng service_tags
    await db.run('DELETE FROM service_tags WHERE id = ?', [id])

    // Gỡ tag khỏi các dịch vụ đang sử dụng
    const matchServices = await db.all<{ id: string; tags: string }[]>(
      "SELECT id, tags FROM dich_vu WHERE tags LIKE ? AND da_xoa = 0",
      [`%${tagName}%`]
    )
    for (const s of matchServices) {
      try {
        let list: string[] = JSON.parse(s.tags)
        if (Array.isArray(list) && list.includes(tagName)) {
          list = list.filter((t) => t !== tagName)
          await db.run('UPDATE dich_vu SET tags = ? WHERE id = ?', [JSON.stringify(list), s.id])
        }
      } catch {}
    }

    return NextResponse.json({
      success: true,
      message: `Đã xóa tag "#${tagName}" và gỡ bỏ khỏi ${matchServices.length} dịch vụ liên quan.`,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi xóa tag' }, { status: 500 })
  }
})


import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { serviceCatalogSchema } from '@/lib/schemas'
import type { DichVu, NhomDichVu } from '@/lib/bill-store'

interface NhomRow {
  id: string
  ten_nhom: string
  thu_tu: number
  da_xoa: number
}

interface DichVuRow {
  id: string
  nhom_dich_vu_id: string
  ten_dich_vu: string
  gia_niem_yet: number
  ty_le_hh: number | null
  thoi_luong_phut: number | null
  da_xoa: number
  tags?: string | null
}

const groupSchema = z.object({
  id: z.string().optional(),
  ten_nhom: z.string().min(1),
  thu_tu: z.number().int().optional(),
  da_xoa: z.boolean().optional(),
})

const postSchema = z.union([
  z.array(serviceCatalogSchema),
  z.object({
    services: z.array(serviceCatalogSchema).optional(),
    groups: z.array(groupSchema).optional(),
  }),
])

export const GET = withLogging('/api/services', 'GET_SERVICES', async () => {
  const db = await getDb()
  const groupsRows = await db.all<NhomRow[]>('SELECT * FROM nhom_dich_vu WHERE da_xoa = 0 ORDER BY thu_tu ASC')
  const servicesRows = await db.all<DichVuRow[]>('SELECT * FROM dich_vu WHERE da_xoa = 0 ORDER BY rowid ASC')

  const groups: NhomDichVu[] = groupsRows.map((g) => ({
    id: g.id,
    ten_nhom: g.ten_nhom,
    thu_tu: Number(g.thu_tu || 0),
    da_xoa: Boolean(g.da_xoa),
  }))
  const services: DichVu[] = servicesRows.map((s) => {
    let parsedTags: string[] = []
    if (s.tags) {
      try {
        parsedTags = typeof s.tags === 'string'
          ? (s.tags.startsWith('[') ? JSON.parse(s.tags) : [s.tags])
          : (Array.isArray(s.tags) ? s.tags : [])
      } catch {
        parsedTags = []
      }
    }
    return {
      id: s.id,
      nhom_dich_vu_id: s.nhom_dich_vu_id,
      ten_dich_vu: s.ten_dich_vu,
      gia_niem_yet: Number(s.gia_niem_yet || 0),
      ty_le_hh: Number(s.ty_le_hh ?? 0.1),
      thoi_luong_phut: Number(s.thoi_luong_phut || 45),
      da_xoa: Boolean(s.da_xoa),
      tags: parsedTags,
    }
  })
  return NextResponse.json({ groups, services })
})

/** Upsert nhóm dịch vụ / dịch vụ theo id. Không xóa cứng — xóa = gửi da_xoa: true (rule 11.1) */
export const POST = withLogging('/api/services', 'UPDATE_SERVICES', async (requestId, request: Request) => {
  const parsed = postSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu dịch vụ không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const inputServices = Array.isArray(parsed.data) ? parsed.data : parsed.data.services || []
  const inputGroups = Array.isArray(parsed.data) ? [] : parsed.data.groups || []

  await withTransaction(async (db) => {
    for (const g of inputGroups) {
      await db.run(
        `INSERT INTO nhom_dich_vu (id, ten_nhom, thu_tu, da_xoa)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           ten_nhom = excluded.ten_nhom,
           thu_tu = excluded.thu_tu,
           da_xoa = excluded.da_xoa`,
        [g.id || `nhom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`, g.ten_nhom, g.thu_tu || 0, g.da_xoa ? 1 : 0]
      )
    }

    for (const s of inputServices) {
      const rawTags = s.tags
      let tagsJson = '[]'
      if (Array.isArray(rawTags)) {
        tagsJson = JSON.stringify(rawTags)
      } else if (typeof rawTags === 'string') {
        tagsJson = rawTags.startsWith('[') ? rawTags : JSON.stringify([rawTags])
      }

      await db.run(
        `INSERT INTO dich_vu (id, nhom_dich_vu_id, ten_dich_vu, gia_niem_yet, ty_le_hh, thoi_luong_phut, da_xoa, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           nhom_dich_vu_id = excluded.nhom_dich_vu_id,
           ten_dich_vu = excluded.ten_dich_vu,
           gia_niem_yet = excluded.gia_niem_yet,
           ty_le_hh = excluded.ty_le_hh,
           thoi_luong_phut = excluded.thoi_luong_phut,
           da_xoa = excluded.da_xoa,
           tags = excluded.tags`,
        [
          s.id || `dv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          s.nhom_dich_vu_id || 'nhom-khac',
          s.ten_dich_vu,
          s.gia_niem_yet,
          s.ty_le_hh ?? 0.1,
          s.thoi_luong_phut || 45,
          s.da_xoa ? 1 : 0,
          tagsJson,
        ]
      )
    }
  })

  return NextResponse.json({ success: true })
})

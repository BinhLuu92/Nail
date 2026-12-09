import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'

interface AuditRow {
  id: string
  bang: string
  ban_ghi_id: string
  hanh_dong: string
  du_lieu_cu: string | null
  du_lieu_moi: string | null
  nguoi_thuc_hien: string | null
  thoi_gian: string
}

function parseJson(value: string | null): Record<string, unknown> | null {
  if (!value) return null
  try {
    return JSON.parse(value) as Record<string, unknown>
  } catch {
    return null
  }
}

export const GET = withLogging('/api/bills/[id]/audit', 'GET_BILL_AUDIT', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const segments = url.pathname.split('/')
  // url format is /api/bills/[id]/audit
  const auditIndex = segments.indexOf('audit')
  const id = auditIndex > 0 ? decodeURIComponent(segments[auditIndex - 1]) : ''

  const db = await getDb()
  const rows = await db.all<AuditRow[]>(
    'SELECT * FROM nhat_ky_thay_doi WHERE ban_ghi_id = ? ORDER BY thoi_gian DESC',
    [id]
  )

  return NextResponse.json(
    rows.map((r) => ({
      ...r,
      du_lieu_cu: parseJson(r.du_lieu_cu),
      du_lieu_moi: parseJson(r.du_lieu_moi),
    }))
  )
})

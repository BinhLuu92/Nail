import type { Database } from 'sqlite'

interface AuditInput {
  ban_ghi_id: string
  hanh_dong: 'INSERT' | 'UPDATE' | 'DELETE'
  du_lieu_cu: Record<string, unknown> | null
  du_lieu_moi: Record<string, unknown> | null
  request?: Request
  bang?: string
}

/** Tên người thao tác lấy từ cookie phiên ths_current_user */
export function getActorName(request?: Request): string | null {
  if (!request) return null
  const match = (request.headers.get('cookie') || '').match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return null
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(match[1]))
    if (parsed && typeof parsed === 'object' && 'ho_ten' in parsed) {
      const name = (parsed as { ho_ten: unknown }).ho_ten
      return typeof name === 'string' ? name : null
    }
  } catch {}
  return null
}

/** Ghi 1 dòng vào nhat_ky_thay_doi (lịch sử sửa bill hiển thị ở /bill) */
export async function ghiNhatKyThayDoi(db: Database, input: AuditInput): Promise<void> {
  await db.run(
    `INSERT INTO nhat_ky_thay_doi (id, bang, ban_ghi_id, hanh_dong, du_lieu_cu, du_lieu_moi, nguoi_thuc_hien, thoi_gian)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      input.bang || 'bills',
      input.ban_ghi_id,
      input.hanh_dong,
      input.du_lieu_cu ? JSON.stringify(input.du_lieu_cu) : null,
      input.du_lieu_moi ? JSON.stringify(input.du_lieu_moi) : null,
      getActorName(input.request),
      new Date().toISOString(),
    ]
  )
}

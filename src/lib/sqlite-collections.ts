import { z } from 'zod'
import { getDb, withTransaction } from '@/lib/db'
import {
  caLamViecSchema,
  phieuThuChiSchema,
  phienDoiChieuSchema,
  chamCongSchema,
  baoCaoVeSinhSchema,
  nhatKyHoatDongSchema,
  thongBaoSchema,
  capBacSchema,
  quyTacKpiSchema,
} from '@/lib/schemas'

/**
 * Các phân hệ dạng "danh sách bản ghi có id" được lưu SQLite theo cùng một khuôn:
 * GET trả toàn bộ (mới nhất trước), POST upsert theo id (không bao giờ xóa bản ghi khác).
 * Tên bảng/cột lấy từ registry này — không lấy từ input người dùng.
 */

type FieldKind = 'text' | 'int' | 'real' | 'bool' | 'json'

interface FieldSpec {
  /** Tên thuộc tính phía JS */
  prop: string
  /** Tên cột SQLite (mặc định = prop) */
  col?: string
  kind: FieldKind
}

interface CollectionDef {
  table: string
  orderBy: string
  limit?: number
  schema: z.ZodType<Record<string, unknown>>
  fields: FieldSpec[]
}

const text = (prop: string): FieldSpec => ({ prop, kind: 'text' })
const int = (prop: string): FieldSpec => ({ prop, kind: 'int' })
const real = (prop: string): FieldSpec => ({ prop, kind: 'real' })
const bool = (prop: string): FieldSpec => ({ prop, kind: 'bool' })
const json = (prop: string, col: string): FieldSpec => ({ prop, col, kind: 'json' })

export const COLLECTIONS = {
  'ca-lam-viec': {
    table: 'ca_lam_viec',
    orderBy: 'mo_ca_luc DESC',
    schema: caLamViecSchema,
    fields: [
      text('id'), text('ngay'), text('ten_ca'), text('nhan_vien_mo_ca'), text('nhan_vien_dong_ca'),
      int('ton_dau'), int('ton_cuoi'), text('trang_thai'), text('mo_ca_luc'), text('dong_ca_luc'),
      text('ly_do_chenh_lech'),
    ],
  },
  'phieu-thu-chi': {
    table: 'phieu_thu_chi',
    orderBy: 'created_at DESC',
    schema: phieuThuChiSchema,
    fields: [
      text('id'), text('ca_id'), text('loai'), int('so_tien'), text('ly_do'), text('nguoi_tao'), text('created_at'),
    ],
  },
  'doi-chieu-ngan-hang': {
    table: 'phien_doi_chieu',
    orderBy: 'ngay_import DESC',
    schema: phienDoiChieuSchema,
    fields: [
      text('id'), text('ten_file'), text('ngay_import'), int('tong_giao_dich'), int('da_khop'),
      int('cho_xu_ly'), int('bo_qua'), json('chi_tiet', 'chi_tiet_json'),
    ],
  },
  'cham-cong': {
    table: 'cham_cong',
    orderBy: 'ngay DESC, check_in DESC',
    schema: chamCongSchema,
    fields: [
      text('id'), text('nhan_vien_id'), text('nhan_vien_ten'), text('ngay'), text('ca'), text('check_in'),
      text('check_out'), text('anh_check_in'), text('anh_check_out'), real('so_gio_cong'),
      text('trang_thai'), bool('di_muon'), text('ghi_chu'),
    ],
  },
  'cap-bac': {
    table: 'cap_bac_nhan_vien',
    orderBy: 'thu_tu ASC, id ASC',
    schema: capBacSchema,
    fields: [
      text('id'), text('ma_cap_bac'), text('ten_cap_bac'), int('luong_theo_gio'),
      real('ty_le_hoa_hong'), text('mo_ta'), int('thu_tu'), int('is_active'),
    ],
  },
  'quy-tac-kpi': {
    table: 'quy_tac_kpi',
    orderBy: 'thu_tu ASC, id ASC',
    schema: quyTacKpiSchema,
    fields: [
      text('id'), text('ten_quy_tac'), text('loai_tieu_chi'), real('gia_tri_dieu_kien'),
      int('tien_thuong'), text('ap_dung_cap_bac_id'), text('mo_ta'), int('thu_tu'), int('is_active'),
    ],
  },
  'bao-cao-ve-sinh': {
    table: 'bao_cao_ve_sinh',
    orderBy: 'created_at DESC',
    schema: baoCaoVeSinhSchema,
    fields: [
      text('id'), text('ngay'), text('nhan_vien_id'), text('nhan_vien_ten'), json('items', 'items_json'),
      text('ghi_chu'), text('created_at'),
    ],
  },
  'nhat-ky-hoat-dong': {
    table: 'nhat_ky_hoat_dong',
    orderBy: 'created_at DESC',
    limit: 2000,
    schema: nhatKyHoatDongSchema,
    fields: [
      text('id'), text('action'), text('mo_ta'), text('nguoi_thuc_hien'), text('vai_tro'),
      text('doi_tuong_id'), text('created_at'),
    ],
  },
  'thong-bao': {
    table: 'thong_bao',
    orderBy: 'created_at DESC',
    limit: 500,
    schema: thongBaoSchema,
    fields: [
      text('id'), text('nhan_vien_id'), text('type'), text('bill_id'), text('customer_name'),
      text('message'), bool('is_read'), text('created_at'),
    ],
  },
} satisfies Record<string, CollectionDef>

export type CollectionName = keyof typeof COLLECTIONS

export function isCollectionName(name: string): name is CollectionName {
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, name)
}

const colOf = (f: FieldSpec) => f.col || f.prop

function toDbValue(f: FieldSpec, value: unknown): string | number | null {
  if (f.kind === 'json') return JSON.stringify(value ?? [])
  if (f.kind === 'bool') return value ? 1 : 0
  if (value === undefined || value === null) return null
  if (f.kind === 'int') return Math.round(Number(value))
  if (f.kind === 'real') return Number(value)
  return String(value)
}

function fromDbValue(f: FieldSpec, value: unknown): unknown {
  if (f.kind === 'json') {
    if (typeof value !== 'string') return []
    try {
      return JSON.parse(value)
    } catch {
      return []
    }
  }
  if (f.kind === 'bool') return Boolean(value)
  if (value === null || value === undefined) return undefined
  if (f.kind === 'int' || f.kind === 'real') return Number(value)
  return value
}

export async function listCollection(name: CollectionName): Promise<Record<string, unknown>[]> {
  const def: CollectionDef = COLLECTIONS[name]
  const db = await getDb()
  const limitSql = def.limit ? ` LIMIT ${def.limit}` : ''
  const rows = await db.all<Record<string, unknown>[]>(`SELECT * FROM ${def.table} ORDER BY ${def.orderBy}${limitSql}`)
  return rows.map((row) => {
    const item: Record<string, unknown> = {}
    for (const f of def.fields) {
      const v = fromDbValue(f, row[colOf(f)])
      if (v !== undefined) item[f.prop] = v
    }
    return item
  })
}

/** Ghi nhật ký nghiệp vụ (hiển thị ở /admin/log) từ phía server */
export async function ghiNhatKyHoatDong(entry: {
  action: string
  mo_ta: string
  nguoi_thuc_hien: string
  vai_tro: string
  doi_tuong_id?: string
}): Promise<void> {
  await upsertCollection('nhat-ky-hoat-dong', {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    created_at: new Date().toISOString(),
  })
}

/** Validate bằng Zod rồi upsert theo id trong 1 transaction. Trả số bản ghi đã ghi. */
export async function upsertCollection(name: CollectionName, input: unknown): Promise<number> {
  const def: CollectionDef = COLLECTIONS[name]
  const items = z.array(def.schema).parse(Array.isArray(input) ? input : [input])
  if (items.length === 0) return 0

  const cols = def.fields.map(colOf)
  const updateCols = cols.filter((c) => c !== 'id')
  const sql = `INSERT INTO ${def.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
    ON CONFLICT(id) DO UPDATE SET ${updateCols.map((c) => `${c} = excluded.${c}`).join(', ')}`

  await withTransaction(async (db) => {
    for (const item of items) {
      await db.run(sql, def.fields.map((f) => toDbValue(f, item[f.prop])))
    }
  })
  return items.length
}

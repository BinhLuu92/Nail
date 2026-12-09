// ============================================================================
// ĐỒNG BỘ VỚI SQLITE
// Mỗi phân hệ giữ 1 cache trong bộ nhớ trình duyệt; nguồn dữ liệu thật là SQLite trên server.
// - get(): trả cache ngay, tự tải lại từ server nếu cache cũ hơn STALE_MS
// - save(list): chỉ gửi các bản ghi mới/đã đổi (upsert theo id) → không ghi đè dữ liệu người khác
// ============================================================================

import { OrderSettings, DEFAULT_ORDER_SETTINGS, formatOrderCode, formatDatePart } from '@/lib/order-settings'

const STALE_MS = 15_000

function emitWindowEvent(eventName: string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(eventName))
}

async function postJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err: unknown = await res.json().catch(() => ({}))
    const message = err && typeof err === 'object' && 'error' in err ? String((err as { error: unknown }).error) : `HTTP ${res.status}`
    throw new Error(message)
  }
}

/** Chỉ lấy các phần tử mới hoặc khác so với danh sách trước (so sánh theo id + nội dung) */
function changedItems<T>(prev: T[], next: T[], getId: (item: T) => string): T[] {
  const prevById = new Map(prev.map((item) => [getId(item), JSON.stringify(item)]))
  return next.filter((item) => prevById.get(getId(item)) !== JSON.stringify(item))
}

interface SyncedCollection<T extends { id: string }> {
  get: () => T[]
  load: (force?: boolean) => Promise<T[]>
  save: (items: T[]) => Promise<void>
  append: (item: T) => Promise<void>
  /** Cập nhật cache bằng dữ liệu vừa đọc từ server (không gửi ngược lên) */
  set: (items: T[]) => void
}

function createSyncedCollection<T extends { id: string }>(apiPath: string, eventName: string): SyncedCollection<T> {
  let cache: T[] = []
  let lastLoadedAt = 0
  let inflight: Promise<T[]> | null = null

  const load = (force = false): Promise<T[]> => {
    if (typeof window === 'undefined') return Promise.resolve(cache)
    if (inflight && !force) return inflight
    inflight = fetch(apiPath)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: unknown) => {
        if (Array.isArray(data)) {
          cache = data as T[]
          lastLoadedAt = Date.now()
          emitWindowEvent(eventName)
        }
        return cache
      })
      .catch((err: unknown) => {
        console.error(`Không tải được dữ liệu từ ${apiPath}:`, err)
        return cache
      })
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  const get = (): T[] => {
    if (typeof window !== 'undefined' && !inflight && Date.now() - lastLoadedAt > STALE_MS) {
      void load()
    }
    return cache
  }

  const save = async (items: T[]): Promise<void> => {
    if (typeof window === 'undefined') return
    const changed = changedItems(cache, items, (i) => i.id)
    cache = items
    emitWindowEvent(eventName)
    if (changed.length === 0) return
    try {
      await postJson(apiPath, changed)
    } catch (err) {
      console.error(`Lưu dữ liệu vào ${apiPath} thất bại:`, err)
      void load(true) // lấy lại dữ liệu thật từ server
      throw err
    }
  }

  const append = (item: T): Promise<void> => save([item, ...cache.filter((x) => x.id !== item.id)])

  const set = (items: T[]) => {
    cache = items
    lastLoadedAt = Date.now()
    emitWindowEvent(eventName)
  }

  return { get, load, save, append, set }
}

/** Gọi save/append mà không chặn giao diện; lỗi đã được log trong helper */
function fireAndForget(promise: Promise<void>) {
  promise.catch(() => undefined)
}

let cachedOrderSettings: OrderSettings = { ...DEFAULT_ORDER_SETTINGS }

export function setCachedOrderSettings(settings: OrderSettings): void {
  cachedOrderSettings = { ...settings }
}

export function getCachedOrderSettings(): OrderSettings {
  return cachedOrderSettings
}

/** Mã bill tự động sinh dựa trên cấu hình Đơn đặt hàng (mặc định HD-ddmmyy-001) */
export function generateBillId(existingBills?: BillData[]): string {
  const d = new Date()
  const bills = existingBills || localBillsCache || []
  const settings = cachedOrderSettings || DEFAULT_ORDER_SETTINGS
  const dateStr = formatDatePart(d, settings.dinh_dang_ngay)
  const sep = settings.ky_tu_noi ?? '-'
  const pre = (settings.tien_to || 'HD').trim()

  // Tìm các bill có mã theo mẫu hôm nay
  const prefixPattern = dateStr ? `${pre}${sep}${dateStr}${sep}` : `${pre}${sep}`
  let maxSeq = 0

  for (const b of bills) {
    if (b.id && b.id.startsWith(prefixPattern)) {
      const suffix = b.id.slice(prefixPattern.length)
      const numMatch = suffix.match(/^(\d+)/)
      if (numMatch) {
        const num = parseInt(numMatch[1], 10)
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num
        }
      }
    }
  }

  const startNum = settings.bat_dau_tu || 1
  const nextSeq = maxSeq >= startNum ? maxSeq + 1 : startNum
  return formatOrderCode(settings, d, nextSeq)
}


export interface LineItem {
  id: string
  dich_vu_id: string
  ten_dich_vu: string
  gia_niem_yet: number
  gia_thuc_thu: number
  so_luong: number
  nv_ghi_de_id?: string | null
  added_at?: string // Implicit timestamp when KTV added this item (e.g. '14:45')
  duration_minutes?: number // Service duration in minutes (e.g. 30)
  is_done?: boolean // Checkbox done confirmed by staff
  completed_at?: string // Timestamp when staff marked service completed (ISO string or 'HH:mm')
  giam_gia_phan_tram?: number // % Giảm giá cho từng dòng (0-100)
  nhom_dich_vu_id?: string // ID nhóm dịch vụ (Nail, Mi, v.v.)
  nhom_dich_vu_ten?: string // Tên nhóm dịch vụ
}

export interface ServiceGroup {
  id: string
  nhan_vien_id: string
  nhom_dich_vu_id: string
  ten_nhom: string
  isExpanded: boolean
  items: LineItem[]
  tong_phu?: number
  giam_gia_phan_bo?: number
  hoa_hong?: number
  ty_le_hh_snapshot?: number
  tip?: number
  tip_phuong_thuc?: 'tien_mat' | 'chuyen_khoan'
  completed_at?: string
}


export interface BillData {
  id: string
  customer_name: string
  customer_phone: string
  customer_deposit: number
  customer_vip_balance: number
  groups: ServiceGroup[]
  discount_amount: number
  discount_type: 'VND' | 'PERCENT'
  use_deposit: boolean
  status: 'dang_thuc_hien' | 'cho_thanh_toan' | 'da_thanh_toan' | 'da_hoan_tien' | 'da_huy'
  created_at: string
  updated_at: string
  last_service_added_at?: string // Implicit timestamp of latest service addition by KTV
  estimated_end_time?: string // Calculated completion time for Floor Plan Map
  created_by: string
  note?: string
  refund_amount?: number // Refund amount (VND)
  refund_reason?: string // Reason for refund
  refunded_at?: string // Refund timestamp
  is_deleted?: boolean // Soft delete flag
  deleted_reason?: string // Reason for soft deletion
  voucher_code?: string // Applied voucher code
  discount_voucher?: number // Amount discounted by voucher
  cash_amount?: number      // Tiền mặt thực nhận
  transfer_amount?: number  // Tiền chuyển khoản thực nhận
  bill_dieu_chinh_cho_id?: string // ID bill gốc nếu đây là bill điều chỉnh hoàn tiền
  thanh_toan_luc?: string // ISO, server ghi khi bill chuyển sang đã thanh toán (chỉ đọc)
  images?: string[] // Base64 or Supabase Storage image URLs
  image_note?: string // Reason if images are missing
  payments?: { id?: string; phuong_thuc: string; so_tien: number; tham_chieu?: string }[] // Payment breakdown
  assigned_staff_ids?: string[] // Danh sách ID nhân viên tham gia phục vụ bill (từ ô Nhân viên + thợ làm dịch vụ)
}

export const initialMockBills: BillData[] = []

/**
 * Giờ dự kiến xong bill ("HH:MM"): các KTV làm song song → lấy nhóm lâu nhất.
 * Thời lượng mỗi dòng: duration_minutes → thời lượng trong danh mục → 30 phút; dòng đã xong không tính.
 */
export function tinhGioKetThucDuKien(
  groups: ServiceGroup[],
  catalog: { id: string; thoi_luong_phut: number }[],
  from: Date = new Date()
): string {
  const minutes = Math.max(
    0,
    ...groups.map((g) =>
      g.items
        .filter((i) => !i.is_done)
        .reduce((s, i) => s + (i.duration_minutes ?? catalog.find((c) => c.id === i.dich_vu_id)?.thoi_luong_phut ?? 30) * (i.so_luong || 1), 0)
    )
  )
  const end = new Date(from.getTime() + minutes * 60_000)
  return `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
}

export interface Voucher {
  ma: string
  gia_tri: number // VND integer
  ngay_phat_hanh: string
  ngay_su_dung?: string | null
  bill_id?: string | null
}

export const initialMockVouchers: Voucher[] = []

export interface PermissionMatrix {
  xem_bao_cao_tong: boolean
  xem_doanh_so_ca_nhan: boolean
  tao_su_bill: boolean
  dien_thong_tin_hoan_tien: boolean
  xoa_bill: boolean
  quan_ly_ca: boolean
  quan_ly_khach_hang: boolean
  quan_ly_kho: boolean
  quan_ly_dich_vu: boolean
  quan_ly_nhan_vien: boolean
  quan_ly_tai_khoan: boolean
  xem_log_he_thong: boolean
  quan_ly_chi_tieu_chu?: boolean
}

export interface RoleItem {
  vai_tro: string
  ten_vai_tro: string
  mo_ta?: string
  is_system?: boolean
  permissions: PermissionMatrix
}

export const defaultPermissions: Record<string, PermissionMatrix> = {
  chu_tiem: {
    xem_bao_cao_tong: true,
    xem_doanh_so_ca_nhan: true,
    tao_su_bill: true,
    dien_thong_tin_hoan_tien: true,
    xoa_bill: true,
    quan_ly_ca: true,
    quan_ly_khach_hang: true,
    quan_ly_kho: true,
    quan_ly_dich_vu: true,
    quan_ly_nhan_vien: true,
    quan_ly_tai_khoan: true,
    xem_log_he_thong: true,
    quan_ly_chi_tieu_chu: true,
  },
  le_tan: {
    xem_bao_cao_tong: false,
    xem_doanh_so_ca_nhan: true,
    tao_su_bill: true,
    dien_thong_tin_hoan_tien: false,
    xoa_bill: true,
    quan_ly_ca: true,
    quan_ly_khach_hang: true,
    quan_ly_kho: true,
    quan_ly_dich_vu: true,
    quan_ly_nhan_vien: false,
    quan_ly_tai_khoan: false,
    xem_log_he_thong: false,
    quan_ly_chi_tieu_chu: false,
  },
  ky_thuat_vien: {
    xem_bao_cao_tong: false,
    xem_doanh_so_ca_nhan: true,
    tao_su_bill: false,
    dien_thong_tin_hoan_tien: false,
    xoa_bill: false,
    quan_ly_ca: false,
    quan_ly_khach_hang: false,
    quan_ly_kho: false,
    quan_ly_dich_vu: false,
    quan_ly_nhan_vien: false,
    quan_ly_tai_khoan: false,
    xem_log_he_thong: false,
    quan_ly_chi_tieu_chu: false,
  },
}

export const defaultRoleItems: RoleItem[] = [
  {
    vai_tro: 'chu_tiem',
    ten_vai_tro: 'Chủ Tiệm',
    mo_ta: 'Toàn quyền quản trị hệ thống, xem báo cáo tài chính và cấu hình cửa hàng',
    is_system: true,
    permissions: defaultPermissions.chu_tiem,
  },
  {
    vai_tro: 'le_tan',
    ten_vai_tro: 'Lễ Tân',
    mo_ta: 'Đón tiếp khách hàng, tạo/sửa bill, quản lý ca làm việc, thu chi và kho',
    is_system: true,
    permissions: defaultPermissions.le_tan,
  },
  {
    vai_tro: 'ky_thuat_vien',
    ten_vai_tro: 'Kỹ Thuật Viên',
    mo_ta: 'Nhân viên trực tiếp làm dịch vụ, theo dõi hoa hồng & doanh số cá nhân',
    is_system: true,
    permissions: defaultPermissions.ky_thuat_vien,
  },
]

let localBillsCache: BillData[] = [...initialMockBills]

export const setCachedBills = (bills: BillData[]): void => {
  if (Array.isArray(bills)) {
    localBillsCache = bills
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_bills_updated'))
    }
  }
}

export const getStoredBills = (): BillData[] => {
  return localBillsCache
}

/** Tải lại toàn bộ bill từ SQLite vào cache (cho trang không dùng react-query) */
export async function loadBills(): Promise<BillData[]> {
  if (typeof window === 'undefined') return localBillsCache
  try {
    const res = await fetch('/api/bills')
    if (res.ok) {
      const data: unknown = await res.json()
      if (Array.isArray(data)) setCachedBills(data as BillData[])
    }
  } catch (err) {
    console.error('Không tải được danh sách bill:', err)
  }
  return localBillsCache
}

/** Lưu bill: chỉ gửi các bill mới / đã thay đổi so với cache lên SQLite */
export const saveStoredBills = async (bills: BillData[] | BillData): Promise<void> => {
  if (typeof window === 'undefined') return
  const newItems = Array.isArray(bills) ? bills : [bills]
  const changed = changedItems(localBillsCache, newItems, (b) => b.id)

  const updatedCache = [...localBillsCache]
  for (const item of newItems) {
    const idx = updatedCache.findIndex((b) => b.id === item.id)
    if (idx >= 0) {
      updatedCache[idx] = item
    } else {
      updatedCache.unshift(item)
    }
  }
  localBillsCache = updatedCache
  window.dispatchEvent(new Event('storage_bills_updated'))

  if (changed.length === 0) return
  try {
    await postJson('/api/bills', changed)
  } catch (err) {
    console.error('Lưu bill vào SQLite thất bại:', err)
    void loadBills() // khôi phục dữ liệu thật từ server
    throw err
  }
}

let localVouchersCache: Voucher[] = [...initialMockVouchers]

export const setCachedVouchers = (vouchers: Voucher[]): void => {
  if (Array.isArray(vouchers)) {
    localVouchersCache = vouchers
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_vouchers_updated'))
    }
  }
}

export const getStoredVouchers = (): Voucher[] => {
  return localVouchersCache
}

/** Đọc danh sách voucher mới nhất từ SQLite (dùng khi áp mã để không dùng dữ liệu cũ) */
export async function loadVouchers(): Promise<Voucher[]> {
  if (typeof window === 'undefined') return localVouchersCache
  try {
    const res = await fetch('/api/vouchers')
    if (res.ok) {
      const data: unknown = await res.json()
      if (Array.isArray(data)) setCachedVouchers(data as Voucher[])
    }
  } catch (err) {
    console.error('Không tải được danh sách voucher:', err)
  }
  return localVouchersCache
}

export const saveStoredVouchers = (vouchers: Voucher[]): void => {
  setCachedVouchers(vouchers)
  if (typeof window === 'undefined') return
  fetch('/api/vouchers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vouchers),
  }).catch((err) => console.error('Failed to sync vouchers to Server DB:', err))
}

let localPermissionsCache: Record<string, PermissionMatrix> = { ...defaultPermissions }

export const setCachedPermissions = (permissions: Record<string, any>): void => {
  if (permissions && typeof permissions === 'object') {
    const merged: Record<string, PermissionMatrix> = { ...defaultPermissions }

    // Merge server or passed roles
    for (const key of Object.keys(permissions)) {
      const item = permissions[key]
      if (!item) continue
      const perms = item.permissions || item
      const isOwner = key === 'chu_tiem'

      merged[key] = {
        ...(defaultPermissions[key] || {}),
        xem_bao_cao_tong: Boolean(perms.xem_bao_cao_tong),
        xem_doanh_so_ca_nhan: Boolean(perms.xem_doanh_so_ca_nhan),
        tao_su_bill: Boolean(perms.tao_su_bill),
        dien_thong_tin_hoan_tien: Boolean(perms.dien_thong_tin_hoan_tien),
        xoa_bill: Boolean(perms.xoa_bill),
        quan_ly_ca: Boolean(perms.quan_ly_ca),
        quan_ly_khach_hang: Boolean(perms.quan_ly_khach_hang),
        quan_ly_kho: Boolean(perms.quan_ly_kho),
        quan_ly_dich_vu: Boolean(perms.quan_ly_dich_vu),
        quan_ly_nhan_vien: Boolean(perms.quan_ly_nhan_vien),
        quan_ly_tai_khoan: Boolean(perms.quan_ly_tai_khoan),
        xem_log_he_thong: Boolean(perms.xem_log_he_thong),
        quan_ly_chi_tieu_chu: isOwner ? true : Boolean(perms.quan_ly_chi_tieu_chu),
      }
    }

    // Đảm bảo Chủ tiệm luôn luôn có toàn quyền và quan_ly_chi_tieu_chu = true
    if (merged.chu_tiem) {
      merged.chu_tiem.quan_ly_chi_tieu_chu = true
    }

    localPermissionsCache = merged
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('ths_permissions', JSON.stringify(merged))
        document.cookie = `ths_permissions=${encodeURIComponent(JSON.stringify(merged))}; path=/; max-age=86400; SameSite=Lax`
      } catch {}
      window.dispatchEvent(new Event('storage_permissions_updated'))
    }
  }
}

export const getStoredPermissions = (): Record<string, PermissionMatrix> => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('ths_permissions')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (parsed && typeof parsed === 'object') {
          const merged: Record<string, PermissionMatrix> = { ...defaultPermissions }
          for (const key of Object.keys(parsed)) {
            const item = parsed[key]
            if (!item) continue
            const perms = item.permissions || item
            const isOwner = key === 'chu_tiem'
            merged[key] = {
              ...(defaultPermissions[key] || {}),
              ...perms,
              quan_ly_chi_tieu_chu: isOwner ? true : Boolean(perms.quan_ly_chi_tieu_chu),
            }
          }
          if (merged.chu_tiem) {
            merged.chu_tiem.quan_ly_chi_tieu_chu = true
          }
          return merged
        }
      }
    } catch {}
  }
  return localPermissionsCache
}

export const saveStoredPermissions = (permissions: Record<string, any>): void => {
  setCachedPermissions(permissions)
  if (typeof window === 'undefined') return
  fetch('/api/permissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(permissions),
  }).catch((err) => console.error('Failed to sync permissions to Server DB:', err))
}

// User accounts module
export interface TaiKhoan {
  id: string
  ten_dang_nhap: string
  mat_khau: string
  ho_ten: string
  vai_tro: string
  nhan_vien_id?: string | null
  is_active: boolean
}

export const initialMockAccounts: TaiKhoan[] = [
  {
    id: 'acc-admin',
    ten_dang_nhap: 'admin',
    mat_khau: '123456',
    ho_ten: 'Phan Minh Khuê',
    vai_tro: 'chu_tiem',
    nhan_vien_id: 'nv-1',
    is_active: true,
  },
]

let localAccountsCache: TaiKhoan[] = [...initialMockAccounts]

export const setCachedAccounts = (accounts: TaiKhoan[]): void => {
  if (Array.isArray(accounts) && accounts.length > 0) {
    localAccountsCache = accounts
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_accounts_updated'))
    }
  }
}

export const getStoredAccounts = (): TaiKhoan[] => {
  return localAccountsCache
}

export const saveStoredAccounts = (accounts: TaiKhoan[]): void => {
  if (typeof window === 'undefined') return
  localAccountsCache = accounts
  window.dispatchEvent(new Event('storage_accounts_updated'))
  fetch('/api/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(accounts),
  }).catch((err) => console.error('Failed to sync accounts to Server DB:', err))
}

export const getCurrentUser = (): TaiKhoan | null => {
  if (typeof window === 'undefined') return null
  try {
    const match = document.cookie.match(new RegExp('(^| )ths_current_user=([^;]+)'))
    if (match) {
      return JSON.parse(decodeURIComponent(match[2]))
    }
  } catch {}
  return null
}

export const setCurrentUser = (user: TaiKhoan | null): void => {
  if (typeof window === 'undefined') return
  if (user) {
    try {
      document.cookie = `ths_current_user=${encodeURIComponent(JSON.stringify(user))}; path=/; max-age=86400; SameSite=Lax`
    } catch {}
  } else {
    try {
      document.cookie = `ths_current_user=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    } catch {}
  }
  window.dispatchEvent(new Event('current_user_updated'))
}


export interface Customer {
  id: string
  ho_ten: string
  sdt: string
  sinh_nhat: string
  ghi_chu: string
  tong_chi_tieu: number
  so_du_the: number
  hang: string
  lan_den_cuoi: string
  so_lan_ghe: number
  ngay_tao: string
}

export interface GiaoDichNganHang {
  id: string
  ngay: string
  so_tien: number
  noi_dung: string
  nguon: string
}

export interface DoiChieuResult {
  id: string
  giao_dich_id: string
  bill_id: string | null
  so_tien_ngan_hang: number
  so_tien_bill: number | null
  trang_thai: 'da_khop' | 'cho_xu_ly' | 'bo_qua'
  khop_tu_dong: boolean
  ghi_chu?: string
  created_at: string
}

export interface PhienDoiChieu {
  id: string
  ten_file: string
  ngay_import: string
  tong_giao_dich: number
  da_khop: number
  cho_xu_ly: number
  bo_qua: number
  chi_tiet: DoiChieuResult[]
}

// --- CUSTOMERS (bảng customers trong SQLite) ---
const customersCollection = createSyncedCollection<Customer>('/api/customers', 'storage_customers_updated')

export const getStoredCustomers = (): Customer[] => customersCollection.get()
export const loadCustomers = (): Promise<Customer[]> => customersCollection.load(true)
export const setCachedCustomers = (customers: Customer[]): void => customersCollection.set(customers)

/** Lưu khách hàng: chỉ gửi khách mới / đã thay đổi */
export const saveStoredCustomers = (customers: Customer[]): Promise<void> => customersCollection.save(customers)

// --- BANK RECONCILIATION (bảng phien_doi_chieu) ---
const doiChieuCollection = createSyncedCollection<PhienDoiChieu>('/api/collections/doi-chieu-ngan-hang', 'storage_doi_chieu_updated')

export const getStoredDoiChieu = (): PhienDoiChieu[] => doiChieuCollection.get()
export const loadDoiChieu = (): Promise<PhienDoiChieu[]> => doiChieuCollection.load(true)
export const saveStoredDoiChieu = (items: PhienDoiChieu[]): void => fireAndForget(doiChieuCollection.save(items))

const defaultTiers = [
  { ten: 'Đồng', nguong_doanh_so: 0 },
  { ten: 'Bạc', nguong_doanh_so: 5000000 },
  { ten: 'Vàng', nguong_doanh_so: 15000000 },
  { ten: 'Vàng VIP', nguong_doanh_so: 30000000 }
]

export async function tinhHangKhachHang(tongChiTieu: number): Promise<string> {
  let tiers: { ten: string; nguong_doanh_so: number }[] = defaultTiers

  try {
    const res = await fetch('/api/hang-khach-hang')
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        tiers = data
      }
    }
  } catch (err) {
    console.error('Failed to calculate customer rank from Server API:', err)
  }

  let currentRank = 'Thành Viên Mới'
  for (const rank of [...tiers].sort((a, b) => a.nguong_doanh_so - b.nguong_doanh_so)) {
    if (tongChiTieu >= rank.nguong_doanh_so) {
      currentRank = rank.ten
    }
  }
  return currentRank
}


/**
 * Tạo / cập nhật khách theo SĐT.
 * - Lưu nháp (totalSpentToAdd = 0, depositDeduction = 0): chỉ cập nhật tên, KHÔNG tính lượt ghé.
 * - Thanh toán: cộng chi tiêu, +1 lượt ghé, trừ số dư thẻ đã dùng, tính lại hạng.
 */
export const saveOrUpdateCustomer = async (name: string, phone: string, totalSpentToAdd = 0, depositDeduction = 0): Promise<void> => {
  if (!name.trim() || !phone.trim()) return
  const isPayment = totalSpentToAdd > 0 || depositDeduction > 0
  const today = new Date().toISOString().split('T')[0]
  // Luôn đọc bản mới nhất từ SQLite để cộng dồn chi tiêu đúng và không tạo khách trùng SĐT
  const customers = await loadCustomers()
  const existingIndex = customers.findIndex(c => c.sdt === phone.trim())

  if (existingIndex >= 0) {
    const updated = [...customers]
    const current = updated[existingIndex]
    const currentSpent = current.tong_chi_tieu || 0
    const newSpent = currentSpent + totalSpentToAdd
    const newHang = isPayment ? await tinhHangKhachHang(newSpent) : current.hang

    if (isPayment && newHang !== current.hang) {
      addNotification({
        nhan_vien_id: 'all', // chủ tiệm & lễ tân
        type: 'ASSIGNED_TO_BILL',
        bill_id: '',
        customer_name: name.trim(),
        message: `Khách hàng ${name.trim()} vừa đạt hạng ${newHang}! Tổng chi tiêu: ${newSpent.toLocaleString()} đ`
      })
    }

    updated[existingIndex] = {
      ...current,
      ho_ten: name.trim(),
      tong_chi_tieu: newSpent,
      so_du_the: Math.max(0, (current.so_du_the || 0) - depositDeduction),
      hang: newHang,
      lan_den_cuoi: isPayment ? today : current.lan_den_cuoi,
      so_lan_ghe: isPayment ? Math.max(1, (current.so_lan_ghe ?? 0)) : (current.so_lan_ghe ?? 0)
    }
    await saveStoredCustomers(updated)
  } else {
    const newSpent = totalSpentToAdd
    const newHang = await tinhHangKhachHang(newSpent)
    const newC: Customer = {
      id: `kh-${Date.now()}`,
      ho_ten: name.trim(),
      sdt: phone.trim(),
      sinh_nhat: '',
      ghi_chu: 'Tự động tạo từ POS',
      tong_chi_tieu: newSpent,
      so_du_the: 0,
      hang: newHang,
      lan_den_cuoi: today,
      so_lan_ghe: isPayment ? 1 : 0,
      ngay_tao: today
    }
    await saveStoredCustomers([newC, ...customers])
  }
}

// --- INVENTORY MODULE ---
export interface VatTu {
  id: string
  ten: string
  don_vi_tinh: string   // "hộp", "chai", "cái"
  ton_kho: number
  ton_toi_thieu: number // cảnh báo khi ton_kho < giá trị này
  gia_nhap: number
}

export interface KhoLog {
  id: string
  vat_tu_id: string
  ten_vat_tu: string
  loai: 'nhap' | 'xuat' | 'dieu_chinh'
  so_luong: number
  nhan_vien_id: string   // ai thực hiện
  nhan_vien_ten: string
  ly_do: string          // "Dùng cho khách" / "Nhập thêm hàng"
  created_at: string     // ISO string
}

// Vật tư (bảng vat_tu). Nhập/xuất/kiểm kê đi qua API riêng để server ghi phieu_kho.
const inventoryCollection = createSyncedCollection<VatTu>('/api/inventory', 'storage_inventory_updated')

export const getStoredInventory = (): VatTu[] => inventoryCollection.get()
export const loadInventory = (): Promise<VatTu[]> => inventoryCollection.load(true)

/** Sửa thông tin vật tư; nếu đổi tồn kho, server tự ghi phiếu điều chỉnh */
export const saveStoredInventory = (inventory: VatTu[]): void => fireAndForget(inventoryCollection.save(inventory))

/** Lịch sử nhập / xuất / điều chỉnh kho (bảng phieu_kho) — chỉ đọc, server tự ghi */
export async function loadInventoryLog(): Promise<KhoLog[]> {
  try {
    const res = await fetch('/api/inventory/lich-su')
    if (res.ok) {
      const data: unknown = await res.json()
      if (Array.isArray(data)) return data as KhoLog[]
    }
  } catch (err) {
    console.error('Không tải được lịch sử kho:', err)
  }
  return []
}

// --- SHIFTS MODULE ---
export interface CaLamViec {
  id: string
  ngay: string              // ISO date "2026-08-22"
  ten_ca: string            // "Ca Sáng", "Ca Chiều"
  nhan_vien_mo_ca: string   // tên người mở ca
  ton_dau: number           // tiền mặt đầu ca (đếm tay)
  ton_cuoi: number           // tiền mặt cuối ca (đếm tay khi kết ca)
  trang_thai: 'dang_mo' | 'da_dong'
  mo_ca_luc: string         // ISO string
  dong_ca_luc?: string      // ISO string
  nhan_vien_dong_ca?: string // tên người kết ca
  ly_do_chenh_lech?: string
}

export interface PhieuThuChi {
  id: string
  ca_id: string             // thuộc ca nào
  loai: 'thu' | 'chi'
  so_tien: number
  ly_do: string
  nguoi_tao: string
  created_at: string        // ISO string
}

const shiftsCollection = createSyncedCollection<CaLamViec>('/api/collections/ca-lam-viec', 'storage_shifts_updated')
const cashVouchersCollection = createSyncedCollection<PhieuThuChi>('/api/collections/phieu-thu-chi', 'storage_cash_vouchers_updated')

export const getStoredShifts = (): CaLamViec[] => shiftsCollection.get()
export const loadShifts = (): Promise<CaLamViec[]> => shiftsCollection.load(true)
export const saveStoredShifts = (shifts: CaLamViec[]): void => fireAndForget(shiftsCollection.save(shifts))

export const getStoredCashVouchers = (): PhieuThuChi[] => cashVouchersCollection.get()
export const loadCashVouchers = (): Promise<PhieuThuChi[]> => cashVouchersCollection.load(true)
export const saveStoredCashVouchers = (vouchers: PhieuThuChi[]): void => fireAndForget(cashVouchersCollection.save(vouchers))

// --- ATTENDANCE MODULE ---
export interface ChamCong {
  id: string
  nhan_vien_id: string
  nhan_vien_ten: string
  ngay: string              // ISO date "2026-08-22"
  ca?: 'sang' | 'chieu' | 'ca_dai' | 'nghi' // Ca làm việc được chọn khi check-in
  check_in?: string         // ISO string khi bấm check-in
  check_out?: string        // ISO string khi bấm check-out
  anh_check_in?: string     // URL ảnh tải lên khi check-in
  anh_check_out?: string    // URL ảnh tải lên khi check-out
  so_gio_cong?: number      // Số giờ làm tính từ check_in đến check_out
  trang_thai: 'chua_cham' | 'da_check_in' | 'da_check_out'
  di_muon: boolean          // true nếu check_in > giờ bắt đầu ca
  ghi_chu?: string
}

const attendanceCollection = createSyncedCollection<ChamCong>('/api/collections/cham-cong', 'storage_attendance_updated')

export const getStoredAttendance = (): ChamCong[] => attendanceCollection.get()
export const setCachedAttendance = (attendance: ChamCong[]): void => attendanceCollection.set(attendance)
export const loadAttendance = (): Promise<ChamCong[]> => attendanceCollection.load(true)
export const saveAttendance = (attendance: ChamCong[]): Promise<void> => attendanceCollection.save(attendance)
export const saveStoredAttendance = (attendance: ChamCong[]): void => fireAndForget(attendanceCollection.save(attendance))

// --- CLEANING REPORTS MODULE ---
export interface BaoCaoVeSinh {
  id: string
  ngay: string             // ISO date
  nhan_vien_id: string
  nhan_vien_ten: string
  items: {
    ten: string            // "Lau sàn", "Lau bàn"...
    da_lam: boolean
  }[]
  ghi_chu?: string
  created_at: string       // ISO string
}

const cleaningCollection = createSyncedCollection<BaoCaoVeSinh>('/api/collections/bao-cao-ve-sinh', 'storage_cleaning_updated')

export const getStoredCleaningReports = (): BaoCaoVeSinh[] => cleaningCollection.get()
export const loadCleaningReports = (): Promise<BaoCaoVeSinh[]> => cleaningCollection.load(true)
export const saveStoredCleaningReports = (reports: BaoCaoVeSinh[]): void => fireAndForget(cleaningCollection.save(reports))

export interface KiemKeDong {
  vat_tu_id: string
  ten_vat_tu: string
  ton_ly_thuyet: number
  ton_thuc_te: number
  chenh_lech: number
  ly_do?: string
}

export interface PhieuKiemKe {
  id: string
  ngay_kiem_ke: string
  nhan_vien_id: string
  nhan_vien_ten: string
  dong: KiemKeDong[]
  trang_thai: 'dang_kiem' | 'da_xac_nhan'
  phieu_dieu_chinh_ids: string[]
  created_at: string
}

export interface LichCa {
  id: string
  nhan_vien_id: string
  ngay: string
  ca: 'sang' | 'chieu' | 'ca_dai' | 'nghi'
  gio_bat_dau: string
  gio_ket_thuc: string
  ghi_chu?: string
}

export interface DonNghiPhep {
  id: string
  nhan_vien_id: string
  nhan_vien_ten: string
  loai: 'nghi_phep' | 'doi_ca'
  ngay_ap_dung: string
  ly_do: string
  doi_voi_nv_id?: string
  doi_voi_nv_ten?: string
  trang_thai: 'cho_duyet' | 'da_duyet' | 'tu_choi'
  nguoi_duyet_id?: string
  nguoi_duyet_ten?: string
  ly_do_tu_choi?: string
  created_at: string
  updated_at?: string
}

export interface AuditEntry {
  id: string
  bang: string
  ban_ghi_id: string
  hanh_dong: 'INSERT' | 'UPDATE' | 'DELETE'
  du_lieu_cu: Record<string, unknown> | null
  du_lieu_moi: Record<string, unknown> | null
  nguoi_thuc_hien: string
  thoi_gian: string
}

export type NotificationType =
  | 'ASSIGNED_TO_BILL'
  | 'LEAVE_REQUEST'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'

export interface Notification {
  id: string
  nhan_vien_id: string
  type: NotificationType
  bill_id: string
  customer_name: string
  message: string
  created_at: string
  is_read: boolean
}

// Thông báo (bảng thong_bao). nhan_vien_id = 'all' → gửi cho chủ tiệm & lễ tân
const notificationsCollection = createSyncedCollection<Notification>('/api/collections/thong-bao', 'storage_notifications_updated')

export const getStoredNotifications = (): Notification[] => notificationsCollection.get()

export const saveStoredNotifications = (notifications: Notification[]): void =>
  fireAndForget(notificationsCollection.save(notifications))

export const addNotification = (notification: Omit<Notification, 'id' | 'created_at' | 'is_read'>): void => {
  if (typeof window === 'undefined') return
  fireAndForget(
    notificationsCollection.append({
      ...notification,
      id: `noti-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
      is_read: false,
    })
  )
}

export const markNotificationRead = (notiId: string): void => {
  const list = notificationsCollection.get()
  if (!list.some((n) => n.id === notiId && !n.is_read)) return
  saveStoredNotifications(list.map((n) => (n.id === notiId ? { ...n, is_read: true } : n)))
}

export const markAllNotificationsRead = (nhanVienId: string): void => {
  const list = notificationsCollection.get()
  if (!list.some((n) => n.nhan_vien_id === nhanVienId && !n.is_read)) return
  saveStoredNotifications(list.map((n) => (n.nhan_vien_id === nhanVienId ? { ...n, is_read: true } : n)))
}

export interface NhanVien {
  id: string
  ho_ten: string
  ten_hien_thi?: string
  sdt: string
  bac_tho: string
  cap_bac_id?: string
  luong_theo_gio?: number
  ty_le_hh_mac_dinh: number
  luong_cung: number
  ngay_vao_lam: string
  dang_lam_viec: boolean
  da_xoa?: boolean
}

// --- CẤP BẬC & LƯƠNG GIỜ MODULE ---
export interface CapBacNhanVien {
  id: string
  ma_cap_bac: string
  ten_cap_bac: string
  luong_theo_gio: number
  ty_le_hoa_hong: number
  mo_ta?: string
  thu_tu?: number
  is_active?: number | boolean
}

const capBacCollection = createSyncedCollection<CapBacNhanVien>('/api/collections/cap-bac', 'storage_cap_bac_updated')
export const getStoredCapBac = (): CapBacNhanVien[] => capBacCollection.get()
export const loadCapBac = (): Promise<CapBacNhanVien[]> => capBacCollection.load(true)
export const saveStoredCapBac = (data: CapBacNhanVien[]): void => fireAndForget(capBacCollection.save(data))

// --- QUY TẮC KPI MODULE ---
export interface QuyTacKpi {
  id: string
  ten_quy_tac: string
  loai_tieu_chi: 'doanh_so' | 'gio_cong' | 'so_luot_khach' | 'co_dinh' | string
  gia_tri_dieu_kien: number
  tien_thuong: number
  ap_dung_cap_bac_id?: string
  mo_ta?: string
  thu_tu?: number
  is_active?: number | boolean
}

const quyTacKpiCollection = createSyncedCollection<QuyTacKpi>('/api/collections/quy-tac-kpi', 'storage_quy_tac_kpi_updated')
export const getStoredQuyTacKpi = (): QuyTacKpi[] => quyTacKpiCollection.get()
export const loadQuyTacKpi = (): Promise<QuyTacKpi[]> => quyTacKpiCollection.load(true)
export const saveStoredQuyTacKpi = (data: QuyTacKpi[]): void => fireAndForget(quyTacKpiCollection.save(data))

export interface DichVu {
  id: string
  nhom_dich_vu_id: string
  ten_dich_vu: string
  gia_niem_yet: number
  ty_le_hh: number
  thoi_luong_phut: number
  da_xoa: boolean
  tags?: string[]
}

export interface NhomDichVu {
  id: string
  ten_nhom: string
  thu_tu: number
  da_xoa: boolean
}

export const defaultStaff: NhanVien[] = []

// Không khởi tạo bằng dữ liệu mẫu: danh sách thật được tải từ bảng nhan_vien
let localStaffCache: NhanVien[] = []
let staffLoadedAt = 0
let staffInflight: Promise<NhanVien[]> | null = null

export const setCachedStaff = (staff: NhanVien[]): void => {
  if (Array.isArray(staff)) {
    localStaffCache = staff
    staffLoadedAt = Date.now()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_staff_updated'))
    }
  }
}

/** Tải danh sách nhân viên từ SQLite vào cache */
export function loadStaff(): Promise<NhanVien[]> {
  if (typeof window === 'undefined') return Promise.resolve(localStaffCache)
  if (staffInflight) return staffInflight
  staffInflight = fetch('/api/staff')
    .then((res) => (res.ok ? res.json() : []))
    .then((data: unknown) => {
      if (Array.isArray(data)) setCachedStaff(data as NhanVien[])
      return localStaffCache
    })
    .catch((err: unknown) => {
      console.error('Không tải được danh sách nhân viên:', err)
      return localStaffCache
    })
    .finally(() => {
      staffInflight = null
    })
  return staffInflight
}

export const defaultGroups: NhomDichVu[] = []
export const defaultServices: DichVu[] = []

// Không khởi tạo bằng danh mục mẫu: danh mục thật tải từ bảng dich_vu / nhom_dich_vu
let localServicesCache: DichVu[] = []
let localServiceGroupsCache: NhomDichVu[] = []
let servicesLoadedAt = 0
let servicesInflight: Promise<void> | null = null

export const setCachedServices = (services: DichVu[]): void => {
  if (Array.isArray(services)) {
    localServicesCache = services
    servicesLoadedAt = Date.now()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_services_updated'))
    }
  }
}

export const setCachedServiceGroups = (groups: NhomDichVu[]): void => {
  if (Array.isArray(groups)) {
    localServiceGroupsCache = groups
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_services_updated'))
    }
  }
}

/** Tải danh mục dịch vụ + nhóm dịch vụ từ SQLite vào cache */
export function loadServices(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (servicesInflight) return servicesInflight
  servicesInflight = fetch('/api/services')
    .then((res) => (res.ok ? res.json() : null))
    .then((data: unknown) => {
      if (data && typeof data === 'object') {
        const { services, groups } = data as { services?: unknown; groups?: unknown }
        if (Array.isArray(groups)) setCachedServiceGroups(groups as NhomDichVu[])
        if (Array.isArray(services)) setCachedServices(services as DichVu[])
      }
    })
    .catch((err: unknown) => console.error('Không tải được danh mục dịch vụ:', err))
    .finally(() => {
      servicesInflight = null
    })
  return servicesInflight
}

export const getStoredStaff = (): NhanVien[] => {
  if (typeof window !== 'undefined' && Date.now() - staffLoadedAt > STALE_MS) void loadStaff()
  return localStaffCache
}

export const getStoredServices = (): DichVu[] => {
  if (typeof window !== 'undefined' && Date.now() - servicesLoadedAt > STALE_MS) void loadServices()
  return localServicesCache
}

export const saveStoredServices = (services: DichVu[]): void => {
  if (typeof window === 'undefined') return
  localServicesCache = services
  window.dispatchEvent(new Event('storage_services_updated'))
  fetch('/api/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ services, groups: localServiceGroupsCache }),
  }).catch((err) => console.error('Failed to sync services to Server DB:', err))
}

export const getStoredServiceGroups = (): NhomDichVu[] => {
  return localServiceGroupsCache
}

export const saveStoredServiceGroups = (groups: NhomDichVu[]): void => {
  if (typeof window === 'undefined') return
  localServiceGroupsCache = groups
  window.dispatchEvent(new Event('storage_services_updated'))
  fetch('/api/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ services: localServicesCache, groups }),
  }).catch((err) => console.error('Failed to sync service groups to Server DB:', err))
}

// --- SKILL MATRIX ---
export interface NangLucNhanVien {
  id: string
  nhan_vien_id: string
  nhom_dich_vu_id: string
  cap_do: 'chua_biet' | 'dang_hoc' | 'lam_duoc' | 'thanh_thao'
}

let localSkillMatrixCache: NangLucNhanVien[] = []

export const setCachedSkillMatrix = (matrix: NangLucNhanVien[]): void => {
  if (Array.isArray(matrix)) {
    localSkillMatrixCache = matrix
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_skill_matrix_updated'))
    }
  }
}

export const getStoredSkillMatrix = (): NangLucNhanVien[] => {
  return localSkillMatrixCache
}

export const saveStoredSkillMatrix = (matrix: NangLucNhanVien[]): void => {
  setCachedSkillMatrix(matrix)
  if (typeof window === 'undefined') return
  fetch('/api/skill-matrix', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(matrix),
  }).catch((err) => console.error('Failed to sync skill matrix to Server DB:', err))
}

// --- MONTHLY COSTS ---
export interface ChiPhiThang {
  id: string
  thang: string              // "2026-08" (YYYY-MM)
  luong_cung: number         // Tổng lương cứng tháng đó
  vat_tu_tieu_hao: number    // Chi phí vật tư tiêu hao
  chi_phi_co_dinh: number    // Thuê mặt bằng, điện nước...
  ghi_chu?: string
  updated_at: string         // ISO string
}

/**
 * Chi phí tháng lưu trong bảng chi_phi (mỗi khoản 1 dòng) để chốt sổ & bảng cân đối đọc được.
 * id dòng: cpt-{YYYY-MM}-{khoản}
 */
interface ChiPhiRow {
  id: string
  ten: string
  so_tien: number
  ky_phan_bo?: 'thang' | 'quy'
  thang: number
  nam: number
  ghi_chu?: string | null
  created_at?: string
}

const COST_PARTS = [
  { key: 'luong_cung', ten: 'Lương cứng' },
  { key: 'vat_tu_tieu_hao', ten: 'Vật tư tiêu hao' },
  { key: 'chi_phi_co_dinh', ten: 'Chi phí cố định (mặt bằng, điện nước...)' },
] as const

let monthlyCostsCache: ChiPhiThang[] = []
let monthlyCostsLoadedAt = 0
let monthlyCostsInflight: Promise<ChiPhiThang[]> | null = null

function rowsToMonthlyCosts(rows: ChiPhiRow[]): ChiPhiThang[] {
  const byMonth = new Map<string, ChiPhiThang>()
  for (const row of rows) {
    const match = /^cpt-(\d{4}-\d{2})-(luong_cung|vat_tu_tieu_hao|chi_phi_co_dinh)$/.exec(row.id)
    if (!match) continue
    const [, thang, part] = match
    const item = byMonth.get(thang) || {
      id: `cpt-${thang}`,
      thang,
      luong_cung: 0,
      vat_tu_tieu_hao: 0,
      chi_phi_co_dinh: 0,
      updated_at: row.created_at || new Date().toISOString(),
    }
    item[part as (typeof COST_PARTS)[number]['key']] = Number(row.so_tien || 0)
    if (part === 'chi_phi_co_dinh' && row.ghi_chu) item.ghi_chu = row.ghi_chu
    byMonth.set(thang, item)
  }
  return Array.from(byMonth.values()).sort((a, b) => b.thang.localeCompare(a.thang))
}

export async function loadMonthlyCosts(): Promise<ChiPhiThang[]> {
  if (typeof window === 'undefined') return monthlyCostsCache
  if (monthlyCostsInflight) return monthlyCostsInflight
  monthlyCostsInflight = fetch('/api/costs')
    .then((res) => (res.ok ? res.json() : []))
    .then((data: unknown) => {
      if (Array.isArray(data)) {
        monthlyCostsCache = rowsToMonthlyCosts(data as ChiPhiRow[])
        monthlyCostsLoadedAt = Date.now()
        emitWindowEvent('storage_monthly_costs_updated')
      }
      return monthlyCostsCache
    })
    .catch((err: unknown) => {
      console.error('Không tải được chi phí tháng:', err)
      return monthlyCostsCache
    })
    .finally(() => {
      monthlyCostsInflight = null
    })
  return monthlyCostsInflight
}

export const getStoredMonthlyCosts = (): ChiPhiThang[] => {
  if (typeof window !== 'undefined' && Date.now() - monthlyCostsLoadedAt > STALE_MS) void loadMonthlyCosts()
  return monthlyCostsCache
}

export const saveStoredMonthlyCosts = async (costs: ChiPhiThang[]): Promise<void> => {
  if (typeof window === 'undefined') return
  const changed = changedItems(monthlyCostsCache, costs, (c) => c.thang)
  monthlyCostsCache = costs
  emitWindowEvent('storage_monthly_costs_updated')
  if (changed.length === 0) return

  const rows: ChiPhiRow[] = changed.flatMap((c) => {
    const [nam, thang] = c.thang.split('-').map(Number)
    return COST_PARTS.map((part) => ({
      id: `cpt-${c.thang}-${part.key}`,
      ten: part.ten,
      so_tien: Math.round(Number(c[part.key] || 0)),
      ky_phan_bo: 'thang' as const,
      thang,
      nam,
      ghi_chu: part.key === 'chi_phi_co_dinh' ? c.ghi_chu || null : null,
    }))
  })

  try {
    await postJson('/api/costs', rows)
  } catch (err) {
    console.error('Lưu chi phí tháng thất bại:', err)
    void loadMonthlyCosts()
    throw err
  }
}

// --- SYSTEM LOGS ---
export interface SystemLog {
  id: string
  action: string           // 'TAO_BILL' | 'XOA_BILL' | 'MO_CA' | 'KET_CA' | 'NAP_THE' | 'SUA_QUYEN' | ...
  mo_ta: string            // "Lễ tân Ngọc Ánh tạo bill BILL-0985 cho khách Nguyễn Văn A"
  nguoi_thuc_hien: string  // Tên người thực hiện
  vai_tro: string          // 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  doi_tuong_id?: string    // ID bill / khách / NV liên quan
  created_at: string       // ISO string
}

// Nhật ký hoạt động (bảng nhat_ky_hoat_dong) — chỉ thêm, không sửa/xóa
const systemLogsCollection = createSyncedCollection<SystemLog>('/api/collections/nhat-ky-hoat-dong', 'storage_system_logs_updated')

export const getStoredSystemLogs = (): SystemLog[] => systemLogsCollection.get()
export const loadSystemLogs = (): Promise<SystemLog[]> => systemLogsCollection.load(true)

export function addSystemLog(log: Omit<SystemLog, 'id' | 'created_at'>): void {
  if (typeof window === 'undefined') return
  fireAndForget(
    systemLogsCollection.append({
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
    })
  )
}



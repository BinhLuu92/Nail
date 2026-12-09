'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BillData,
  Customer,
  NhanVien,
  TaiKhoan,
  DichVu,
  NhomDichVu,
  getStoredBills,
  saveStoredBills,
  setCachedBills,
  getStoredCustomers,
  saveStoredCustomers,
  setCachedCustomers,
  getStoredStaff,
  setCachedStaff,
  getStoredAccounts,
  setCachedAccounts,
  getStoredServices,
  setCachedServices,
  getStoredServiceGroups,
  setCachedServiceGroups,
  Voucher,
  getStoredVouchers,
  setCachedVouchers,
  PermissionMatrix,
  getStoredPermissions,
  setCachedPermissions,
  NangLucNhanVien,
  getStoredSkillMatrix,
  setCachedSkillMatrix,
  CapBacNhanVien,
  QuyTacKpi,
  ChamCong,
  LichCa,
  DonNghiPhep,
  getStoredCapBac,
  loadCapBac,
  saveStoredCapBac,
  getStoredQuyTacKpi,
  loadQuyTacKpi,
  saveStoredQuyTacKpi,
  getStoredAttendance,
  setCachedAttendance,
  saveAttendance,
} from '@/lib/bill-store'
import { StoreProfile, DEFAULT_STORE_PROFILE, getStoreProfile, saveStoreProfile, setCachedStoreProfile } from '@/lib/store-config'
import { OrderSettings, DEFAULT_ORDER_SETTINGS } from '@/lib/order-settings'

// 1. Bills Queries & Mutations
export function useBillsQuery() {
  return useQuery<BillData[]>({
    queryKey: ['bills'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/bills')
        if (!res.ok) {
          throw new Error('Failed to fetch bills from server')
        }
        const data = await res.json()
        if (Array.isArray(data)) {
          setCachedBills(data) // Keep local cache & window event listeners in sync
          return data
        }
      } catch (err) {
        console.warn('Falling back to stored bills:', err)
      }
      return getStoredBills()
    },
    staleTime: 1000,
    refetchInterval: 3000, // 3s auto-sync for multi-tab / multi-browser
    refetchOnWindowFocus: true,
  })
}

export function useSaveBillsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (bills: BillData[] | BillData) => {
      // Chỉ gửi bill mới / đã đổi lên SQLite (1 request), lỗi sẽ được ném ra cho trang xử lý
      await saveStoredBills(Array.isArray(bills) ? bills : [bills])
      return { success: true }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bills'] })
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
      queryClient.invalidateQueries({ queryKey: ['shift-cashbook'] })
      queryClient.invalidateQueries({ queryKey: ['doanh-so'] })
    },
  })
}

// 2. Customers Queries & Mutations
export function useCustomersQuery() {
  return useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/customers')
        if (!res.ok) {
          throw new Error('Failed to fetch customers from server')
        }
        const data = await res.json()
        if (Array.isArray(data)) {
          setCachedCustomers(data) // chỉ cập nhật cache, không gửi ngược lên server
          return data
        }
      } catch (err) {
        console.warn('Falling back to stored customers:', err)
      }
      return getStoredCustomers()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveCustomersMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (customers: Customer[]) => {
      // Chỉ gửi khách mới / đã đổi
      await saveStoredCustomers(customers)
      return { success: true }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}

export function useDeleteCustomerMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch('/api/customers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi khi xóa khách hàng')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}

// 3. Doanh số Queries
export function useDoanhSoQuery() {
  return useQuery({
    queryKey: ['doanh-so'],
    queryFn: async () => {
      const res = await fetch('/api/doanh-so')
      if (!res.ok) {
        throw new Error('Failed to fetch doanh so')
      }
      return res.json()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

// 4. Store Profile Queries & Mutations
export function useStoreProfileQuery() {
  return useQuery<StoreProfile>({
    queryKey: ['store-profile'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/store-profile')
        if (res.ok) {
          const data = await res.json()
          if (data && typeof data === 'object') {
            const merged = { ...DEFAULT_STORE_PROFILE, ...data }
            setCachedStoreProfile(merged)
            return merged
          }
        }
      } catch (err) {
        console.warn('Falling back to local store profile:', err)
      }
      return getStoreProfile()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveStoreProfileMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (profile: Partial<StoreProfile>) => {
      const updated = saveStoreProfile(profile)
      const res = await fetch('/api/store-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      })
      if (!res.ok) {
        throw new Error('Lỗi lưu cấu hình cửa hàng lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-profile'] })
    },
  })
}

// 5. Staff Queries & Mutations
export function useStaffQuery() {
  return useQuery<NhanVien[]>({
    queryKey: ['staff'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/staff')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setCachedStaff(data)
            return data
          }
        }
      } catch (err) {
        console.warn('Falling back to stored staff:', err)
      }
      return getStoredStaff()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveStaffMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (staff: NhanVien[] | NhanVien) => {
      // Mảng = danh sách đầy đủ (server xóa mềm người bị bỏ ra); 1 object = chỉ cập nhật người đó
      if (Array.isArray(staff)) setCachedStaff(staff)

      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(staff),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || 'Lỗi lưu thông tin nhân viên lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] })
    },
  })
}

// 6. Thống kê ảnh sản phẩm Query
export function useThongKeAnhQuery(ngay: string, nhanVienId?: string) {
  return useQuery({
    queryKey: ['thong-ke-anh', ngay, nhanVienId || 'all'],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (ngay) params.set('ngay', ngay)
      if (nhanVienId && nhanVienId !== 'all') params.set('nhan_vien_id', nhanVienId)

      const res = await fetch(`/api/thong-ke-anh?${params.toString()}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Lỗi tải dữ liệu thống kê ảnh')
      }
      return res.json()
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}

// 7. Báo cáo đơn hàng Query
export interface BaoCaoDonHangQueryParams {
  tu_ngay?: string
  den_ngay?: string
  nhan_vien_id?: string
  trang_thai?: string
  search?: string
  page?: number
  per_page?: number
}

export function useBaoCaoDonHangQuery(params: BaoCaoDonHangQueryParams) {
  return useQuery({
    queryKey: ['bao-cao-don-hang', params],
    queryFn: async () => {
      const urlParams = new URLSearchParams()
      if (params.tu_ngay) urlParams.set('tu_ngay', params.tu_ngay)
      if (params.den_ngay) urlParams.set('den_ngay', params.den_ngay)
      if (params.nhan_vien_id && params.nhan_vien_id !== 'all') urlParams.set('nhan_vien_id', params.nhan_vien_id)
      if (params.trang_thai && params.trang_thai !== 'all') urlParams.set('trang_thai', params.trang_thai)
      if (params.search) urlParams.set('search', params.search)
      if (params.page) urlParams.set('page', String(params.page))
      if (params.per_page) urlParams.set('per_page', String(params.per_page))

      const res = await fetch(`/api/bao-cao/don-hang?${urlParams.toString()}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Lỗi tải dữ liệu báo cáo đơn hàng')
      }
      return res.json()
    },
    staleTime: 5000,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  })
}

// 8. Batch Bill Images Query
export function useBatchBillImagesQuery(billIds: string[]) {
  return useQuery({
    queryKey: ['batch-bill-images', billIds.slice().sort().join(',')],
    queryFn: async () => {
      if (billIds.length === 0) return {}
      const res = await fetch(`/api/bills/images/batch?bill_ids=${encodeURIComponent(billIds.join(','))}`)
      if (!res.ok) {
        return {}
      }
      return res.json()
    },
    enabled: billIds.length > 0,
    staleTime: 60000,
  })
}

// 9. Accounts Queries & Mutations
export function useAccountsQuery() {
  return useQuery<TaiKhoan[]>({
    queryKey: ['accounts'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/accounts')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setCachedAccounts(data)
            return data
          }
        }
      } catch (err) {
        console.warn('Falling back to stored accounts:', err)
      }
      return getStoredAccounts()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveAccountsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (accounts: TaiKhoan[] | TaiKhoan) => {
      if (Array.isArray(accounts)) setCachedAccounts(accounts)

      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accounts),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi lưu tài khoản lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
  })
}

// 10. Services & Groups Queries & Mutations
export function useServicesQuery() {
  return useQuery<{ groups: NhomDichVu[]; services: DichVu[] }>({
    queryKey: ['services'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/services')
        if (res.ok) {
          const data = await res.json()
          if (data && typeof data === 'object') {
            if (Array.isArray(data.groups) && data.groups.length > 0) {
              setCachedServiceGroups(data.groups)
            }
            if (Array.isArray(data.services) && data.services.length > 0) {
              setCachedServices(data.services)
            }
            return {
              groups: Array.isArray(data.groups) && data.groups.length > 0 ? data.groups : getStoredServiceGroups(),
              services: Array.isArray(data.services) && data.services.length > 0 ? data.services : getStoredServices(),
            }
          }
        }
      } catch (err) {
        console.warn('Falling back to stored services:', err)
      }
      return {
        groups: getStoredServiceGroups(),
        services: getStoredServices(),
      }
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveServicesMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ services, groups }: { services?: DichVu[]; groups?: NhomDichVu[] }) => {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services, groups }),
      })

      const text = await res.text()
      let data: any = {}
      try {
        data = text ? JSON.parse(text) : {}
      } catch (e) {
        console.warn('Response is not JSON:', text)
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || 'Lỗi lưu danh mục dịch vụ lên Server')
      }

      // Chỉ cập nhật cache sau khi Server đã xác nhận lưu thành công
      if (services) setCachedServices(services)
      if (groups) setCachedServiceGroups(groups)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      queryClient.invalidateQueries({ queryKey: ['nhom-dich-vu'] })
    },
  })
}

// 10.1 Nhóm Dịch Vụ Queries & Mutations
export function useNhomDichVuQuery() {
  return useQuery<{ id: string; ten_nhom: string; thu_tu: number; da_xoa: boolean; so_luong_dich_vu: number }[]>({
    queryKey: ['nhom-dich-vu'],
    queryFn: async () => {
      const res = await fetch('/api/nhom-dich-vu')
      if (!res.ok) {
        throw new Error('Không thể tải danh mục nhóm dịch vụ từ server')
      }
      const data = await res.json()
      return data.groups || []
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveNhomDichVuMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { id?: string; ten_nhom: string; thu_tu?: number; da_xoa?: boolean }) => {
      const res = await fetch('/api/nhom-dich-vu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi lưu nhóm dịch vụ')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nhom-dich-vu'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useDeleteNhomDichVuMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/nhom-dich-vu?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi xóa nhóm dịch vụ')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nhom-dich-vu'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

// 11. Vouchers Queries & Mutations
export function useVouchersQuery() {
  return useQuery<Voucher[]>({
    queryKey: ['vouchers'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/vouchers')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            setCachedVouchers(data)
            return data
          }
        }
      } catch (err) {
        console.warn('Falling back to stored vouchers:', err)
      }
      return getStoredVouchers()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveVouchersMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (vouchers: Voucher[]) => {
      setCachedVouchers(vouchers)
      const res = await fetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vouchers),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi lưu danh sách voucher lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vouchers'] })
    },
  })
}

// 12. Permissions Queries & Mutations
export function usePermissionsQuery() {
  return useQuery<Record<string, any>>({
    queryKey: ['permissions'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/permissions')
        if (res.ok) {
          const data = await res.json()
          if (data && typeof data === 'object') {
            setCachedPermissions(data)
            return data
          }
        }
      } catch (err) {
        console.warn('Falling back to stored permissions:', err)
      }
      return getStoredPermissions()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSavePermissionsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (permissions: Record<string, any>) => {
      setCachedPermissions(permissions)
      const res = await fetch('/api/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(permissions),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi lưu ma trận phân quyền lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] })
    },
  })
}

// 13. Skill Matrix Queries & Mutations
export function useSkillMatrixQuery() {
  return useQuery<NangLucNhanVien[]>({
    queryKey: ['skill-matrix'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/skill-matrix')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            setCachedSkillMatrix(data)
            return data
          }
        }
      } catch (err) {
        console.warn('Falling back to stored skill matrix:', err)
      }
      return getStoredSkillMatrix()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveSkillMatrixMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (skills: NangLucNhanVien[]) => {
      setCachedSkillMatrix(skills)
      const res = await fetch('/api/skill-matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(skills),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi lưu ma trận năng lực lên Server')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skill-matrix'] })
    },
  })
}

// 14. Chốt Sổ Định Kỳ Queries & Mutations
import type { ChotSoRecord } from '@/lib/chot-so-utils'
import type { CanDoiReportResponse } from '@/app/api/can-doi-ke-toan/route'

export function useChotSoQuery() {
  return useQuery<ChotSoRecord[]>({
    queryKey: ['chot-so'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/chot-so')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) return data
        }
      } catch (err) {
        console.warn('Failed to fetch chot-so records:', err)
      }
      return []
    },
    staleTime: 3000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function usePerformChotSoMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { thang: string; nguoi_chot_id: string; nguoi_chot_ten: string; ghi_chu?: string }) => {
      const res = await fetch('/api/chot-so', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi thực hiện chốt sổ')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chot-so'] })
      queryClient.invalidateQueries({ queryKey: ['can-doi-ke-toan'] })
      queryClient.invalidateQueries({ queryKey: ['bills'] })
      queryClient.invalidateQueries({ queryKey: ['doanh-so'] })
    },
  })
}

export function useMoChotSoMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { thang: string; trang_thai: 'da_chot' | 'mo_chot'; nguoi_thuc_hien: string; ly_do?: string }) => {
      const res = await fetch('/api/chot-so', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || err.message || 'Lỗi cập nhật trạng thái chốt sổ')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chot-so'] })
      queryClient.invalidateQueries({ queryKey: ['can-doi-ke-toan'] })
      queryClient.invalidateQueries({ queryKey: ['bills'] })
    },
  })
}

// 15. Bảng Cân Đối Kế Toán Query
export function useCanDoiKeToanQuery(thang?: string, tuNgay?: string, denNgay?: string) {
  return useQuery<CanDoiReportResponse>({
    queryKey: ['can-doi-ke-toan', thang, tuNgay, denNgay],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (thang) params.set('thang', thang)
      if (tuNgay) params.set('tu_ngay', tuNgay)
      if (denNgay) params.set('den_ngay', denNgay)

      const res = await fetch(`/api/can-doi-ke-toan?${params.toString()}`)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi tải Bảng cân đối kế toán')
      }
      return res.json()
    },
    staleTime: 5000,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  })
}

// 16. Ca Làm Việc & Sổ Quỹ Queries & Mutations
export function useCurrentShiftQuery() {
  return useQuery<{
    ca: any
    so_quy: any
    ton_dau_goi_y: number
  }>({
    queryKey: ['currentShift'],
    queryFn: async () => {
      const res = await fetch('/api/ca/hien-tai')
      if (!res.ok) {
        throw new Error('Lỗi tải thông tin ca hiện tại')
      }
      return res.json()
    },
    staleTime: 1000,
    refetchInterval: 3000, // 3s auto-sync multi-browser
    refetchOnWindowFocus: true,
  })
}

export function useOpenShiftMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { ten_ca: string; ton_dau: number; ly_do_lech_ban_giao?: string; danh_sach_nhan_vien?: string[] }) => {
      const res = await fetch('/api/ca/mo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi mở ca làm việc')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
    },
  })
}

export function useUpdateTonDauMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { ton_dau: number; ly_do?: string }) => {
      const res = await fetch('/api/ca/hien-tai', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi cập nhật tồn đầu ca')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
    },
  })
}

export function useCloseShiftMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ caId, payload }: { caId: string; payload: { ton_thuc_te: number; tien_de_lai: number; ly_do_chenh_lech?: string; kiem_dem_json?: string } }) => {
      const res = await fetch(`/api/ca/${caId}/ket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi kết thúc ca làm việc')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
    },
  })
}

export function useApproveShiftMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ caId, ghi_chu }: { caId: string; ghi_chu?: string }) => {
      const res = await fetch(`/api/ca/${caId}/duyet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ghi_chu }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi duyệt chênh lệch ca')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
    },
  })
}

export function useShiftHistoryQuery(filters?: { tu?: string; den?: string; nguoi?: string; co_lech?: boolean }) {
  return useQuery<{ shifts: any[] }>({
    queryKey: ['shiftHistory', filters?.tu, filters?.den, filters?.nguoi, filters?.co_lech],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filters?.tu) params.set('tu', filters.tu)
      if (filters?.den) params.set('den', filters.den)
      if (filters?.nguoi) params.set('nguoi', filters.nguoi)
      if (filters?.co_lech) params.set('co_lech', 'true')

      const res = await fetch(`/api/ca?${params.toString()}`)
      if (!res.ok) {
        throw new Error('Lỗi tải lịch sử ca làm việc')
      }
      return res.json()
    },
    staleTime: 3000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useCashbookCategoriesQuery() {
  return useQuery<{ categories: any[] }>({
    queryKey: ['cashbookCategories'],
    queryFn: async () => {
      const res = await fetch('/api/danh-muc-thu-chi')
      if (!res.ok) {
        throw new Error('Lỗi tải danh mục thu/chi')
      }
      return res.json()
    },
    staleTime: 60000,
  })
}

export function useCreatePhieuThuChiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      loai: 'thu' | 'chi'
      danh_muc_id: string
      so_tien: number
      ly_do: string
      doi_tuong_id?: string
      nhan_vien_lien_quan_id?: string
      anh_chung_tu?: string
      items_nhap_kho?: Array<{
        vat_tu_id: string
        ten_vat_tu: string
        so_luong: number
        don_gia: number
        thanh_tien: number
        vat_tu_bien_the_id?: string
      }>
    }) => {
      const res = await fetch('/api/phieu-thu-chi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi lập phiếu thu/chi')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useCancelPhieuThuChiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ phieuId, ly_do_huy }: { phieuId: string; ly_do_huy: string }) => {
      const res = await fetch(`/api/phieu-thu-chi/${phieuId}/huy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ly_do_huy }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Lỗi hủy phiếu thu/chi')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
    },
  })
}

// 17. Inventory Queries & Mutations
export function useInventoryQuery() {
  return useQuery<any[]>({
    queryKey: ['inventory'],
    queryFn: async () => {
      const res = await fetch('/api/inventory')
      if (!res.ok) {
        throw new Error('Không thể tải danh sách tồn kho')
      }
      return res.json()
    },
    staleTime: 1000,
    refetchInterval: 3000, // 3s auto-refetch
    refetchOnWindowFocus: true,
  })
}

export function useInventoryLogsQuery() {
  return useQuery<any[]>({
    queryKey: ['inventory-logs'],
    queryFn: async () => {
      const res = await fetch('/api/inventory/lich-su')
      if (!res.ok) {
        throw new Error('Không thể tải lịch sử nhập/xuất kho')
      }
      return res.json()
    },
    staleTime: 1000,
    refetchInterval: 3000,
    refetchOnWindowFocus: true,
  })
}

export function useInventoryAuditQuery() {
  return useQuery<any[]>({
    queryKey: ['inventory-audit'],
    queryFn: async () => {
      const res = await fetch('/api/inventory/kiem-ke')
      if (!res.ok) {
        throw new Error('Không thể tải lịch sử kiểm kê kho')
      }
      return res.json()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useInventoryReportQuery(filters?: { from?: string; to?: string; vat_tu_id?: string }) {
  const queryParams = new URLSearchParams()
  if (filters?.from) queryParams.set('from', filters.from)
  if (filters?.to) queryParams.set('to', filters.to)
  if (filters?.vat_tu_id) queryParams.set('vat_tu_id', filters.vat_tu_id)

  return useQuery<any>({
    queryKey: ['inventory-report', filters?.from, filters?.to, filters?.vat_tu_id],
    queryFn: async () => {
      const res = await fetch(`/api/inventory/report?${queryParams.toString()}`)
      if (!res.ok) {
        throw new Error('Không thể tải báo cáo nhập xuất tồn theo đặc tính')
      }
      return res.json()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useIssueStockMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      action: 'transaction'
      loai: 'nhap' | 'xuat' | 'dieu_chinh'
      vat_tu_id: string
      bien_the_id?: string
      so_luong: number
      don_gia?: number
      nhan_vien_id?: string
      ghi_chu?: string
    }) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi thực hiện giao dịch kho')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useAddStockMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      action: 'create'
      ten: string
      ma_vat_tu?: string
      nhom_vat_tu?: string
      don_vi_tinh: string
      ton_kho_ban_dau: number
      ton_toi_thieu: number
      gia_nhap: number
      nhan_vien_id?: string
    }) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi thêm vật tư mới')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useAddStockWithVariantsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      action: 'create_with_variants'
      ten: string
      ma_vat_tu?: string
      nhom_vat_tu?: string
      don_vi_tinh: string
      nhan_vien_id?: string
      variants: Array<{
        sku: string
        ten_bien_the: string
        dac_tinh_json?: Record<string, string>
        dac_tinh_tom_tat?: string
        gia_nhap: number
        gia_ban: number
        ton_kho_ban_dau: number
        ton_toi_thieu: number
      }>
    }) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi thêm vật tư có biến thể')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useEditStockMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (items: any[]) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(items),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi cập nhật thông tin vật tư')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
    },
  })
}

export function useConfirmAuditMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      nhan_vien_id: string
      nhan_vien_ten: string
      dong: any[]
      trang_thai: string
    }) => {
      const res = await fetch('/api/inventory/kiem-ke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi xác nhận kiểm kê')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-logs'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-audit'] })
    },
  })
}

export function useUpdateSingleStockMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      id: string
      ten: string
      ma_vat_tu?: string
      nhom_vat_tu?: string
      don_vi_tinh: string
      ton_toi_thieu?: number
      gia_nhap?: number
      cac_dac_tinh?: any
    }) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi cập nhật thông tin vật tư')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useResolveOrCreateVariantMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      vat_tu_id: string
      dac_tinh: Record<string, string>
      gia_nhap?: number
    }) => {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resolve_or_create_variant', ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi xử lý đặc tính biến thể')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useDeleteStockMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/inventory?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi xóa vật tư')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

// 22. Chủ Tiệm Chi Tiêu & Cấp Quỹ Tiệm
export function useChuTiemChiTieuQuery() {
  return useQuery({
    queryKey: ['chu-tiem-chi-tieu'],
    queryFn: async () => {
      const res = await fetch('/api/chu-tiem/chi-tieu')
      if (!res.ok) {
        throw new Error('Lỗi tải dữ liệu chi tiêu của Chủ tiệm')
      }
      return res.json()
    },
    staleTime: 3000,
    refetchInterval: 10000,
  })
}

export function useChuTiemMuaVatTuMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      so_tien: number
      ghi_chu?: string
      items: Array<{
        vat_tu_id: string
        ten_vat_tu: string
        so_luong: number
        don_gia: number
        thanh_tien: number
        vat_tu_bien_the_id?: string
        don_vi_tinh?: string
        sku?: string
      }>
    }) => {
      const res = await fetch('/api/chu-tiem/chi-tieu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mua_vat_tu', ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi lưu thông tin mua vật tư')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chu-tiem-chi-tieu'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

export function useChuTiemCapQuyMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      so_tien: number
      ghi_chu?: string
      ca_id?: string
      nhan_vien_nhan?: string
      nhan_vien_nhan_id?: string
    }) => {
      const res = await fetch('/api/chu-tiem/chi-tieu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cap_quy_tiem', ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi cấp quỹ cho tiệm')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chu-tiem-chi-tieu'] })
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
    },
  })
}

export function useChuTiemChiPhiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      so_tien: number
      danh_muc_ten: string
      ghi_chu: string
      hinh_thuc_thanh_toan?: string
      nguoi_nhan?: string
    }) => {
      const res = await fetch('/api/chu-tiem/chi-tieu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'chi_phi', ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi ghi nhận chi phí chủ tiệm')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chu-tiem-chi-tieu'] })
    },
  })
}

export function useChuTiemXoaPhieuMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string }) => {
      const res = await fetch('/api/chu-tiem/chi-tieu', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi xóa phiếu chi tiêu')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chu-tiem-chi-tieu'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-report'] })
    },
  })
}

// 21. Order Settings Queries & Mutations
export interface OrderSettingsResponse {
  settings: OrderSettings
  samples: string[]
  updated_at: string
}

export function useOrderSettingsQuery() {
  return useQuery<OrderSettingsResponse>({
    queryKey: ['order-settings'],
    queryFn: async () => {
      const res = await fetch('/api/settings/don-hang')
      if (!res.ok) {
        throw new Error('Lỗi khi tải cấu hình đơn hàng từ máy chủ')
      }
      return res.json()
    },
    staleTime: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useUpdateOrderSettingsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Partial<OrderSettings>) => {
      const res = await fetch('/api/settings/don-hang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi khi cập nhật cấu hình đơn hàng')
      }
      return data as OrderSettingsResponse
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order-settings'] })
      queryClient.invalidateQueries({ queryKey: ['next-order-code'] })
    },
  })
}

export function useNextOrderCodeQuery() {
  return useQuery<{ nextCode: string; sequence: number; settings: OrderSettings; today: string }>({
    queryKey: ['next-order-code'],
    queryFn: async () => {
      const res = await fetch('/api/settings/next-order-code')
      if (!res.ok) {
        throw new Error('Lỗi khi sinh mã đơn tiếp theo')
      }
      return res.json()
    },
    staleTime: 1000,
    refetchOnWindowFocus: true,
  })
}

// 22. Service Tags Queries & Mutations
export interface ServiceTagItem {
  id: string
  name: string
  color?: string | null
  thu_tu: number
  created_at: string
}

export function useServiceTagsQuery() {
  return useQuery<ServiceTagItem[]>({
    queryKey: ['serviceTags'],
    queryFn: async () => {
      const res = await fetch('/api/service-tags')
      if (!res.ok) throw new Error('Không thể tải danh sách tag dịch vụ')
      return res.json()
    },
    staleTime: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useCreateServiceTagMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; color?: string }) => {
      const res = await fetch('/api/service-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi tạo tag mới')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceTags'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useUpdateServiceTagMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string; name: string; color?: string; thu_tu?: number }) => {
      const res = await fetch('/api/service-tags', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi cập nhật tag')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceTags'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useDeleteServiceTagMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/service-tags?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi xóa tag')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceTags'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

// 14. Cấp Bậc & Lương Theo Giờ
export function useCapBacQuery() {
  return useQuery<CapBacNhanVien[]>({
    queryKey: ['capBac'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/collections/cap-bac')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) return data
        }
      } catch (err) {
        console.warn('Falling back to local cap-bac:', err)
      }
      return getStoredCapBac()
    },
    staleTime: 5000,
  })
}

export function useSaveCapBacMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CapBacNhanVien[] | CapBacNhanVien) => {
      const res = await fetch('/api/collections/cap-bac', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.isArray(data) ? data : [data]),
      })
      const json = await res.json()
      if (!res.ok || json.error) throw new Error(json.error || 'Lỗi lưu cấp bậc')
      return json
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['capBac'] })
      queryClient.invalidateQueries({ queryKey: ['staff'] })
    },
  })
}

// 15. Quy Tắc KPI
export function useQuyTacKpiQuery() {
  return useQuery<QuyTacKpi[]>({
    queryKey: ['quyTacKpi'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/collections/quy-tac-kpi')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) return data
        }
      } catch (err) {
        console.warn('Falling back to local quy-tac-kpi:', err)
      }
      return getStoredQuyTacKpi()
    },
    staleTime: 5000,
  })
}

export function useSaveQuyTacKpiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: QuyTacKpi[] | QuyTacKpi) => {
      const res = await fetch('/api/collections/quy-tac-kpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.isArray(data) ? data : [data]),
      })
      const json = await res.json()
      if (!res.ok || json.error) throw new Error(json.error || 'Lỗi lưu quy tắc KPI')
      return json
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quyTacKpi'] })
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })
}

// 26. Danh Muc Chi Phi Queries & Mutations
export interface DanhMucChiPhiItem {
  id: string
  ma: string
  ten: string
  nhom: 'co_dinh' | 'bien_doi' | 'van_hanh' | 'nhan_su' | 'khac'
  mo_ta?: string
  thu_tu: number
  kich_hoat: boolean
  created_at?: string
  updated_at?: string
}

export function useDanhMucChiPhiQuery(options?: { includeInactive?: boolean }) {
  const includeInactive = options?.includeInactive ?? false
  return useQuery<{ success: boolean; data: DanhMucChiPhiItem[]; stats: { tong: number; kich_hoat: number; tam_ngung: number } }>({
    queryKey: ['danh-muc-chi-phi', includeInactive],
    queryFn: async () => {
      const res = await fetch(`/api/danh-muc/chi-phi?include_inactive=${includeInactive}`)
      if (!res.ok) throw new Error('Lỗi khi tải danh mục chi phí')
      return res.json()
    },
    staleTime: 5000,
  })
}

export function useCreateDanhMucChiPhiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      ten: string
      ma?: string
      nhom?: string
      mo_ta?: string
      thu_tu?: number
      kich_hoat?: boolean
    }) => {
      const res = await fetch('/api/danh-muc/chi-phi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi tạo danh mục chi phí')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['danh-muc-chi-phi'] })
    },
  })
}

export function useUpdateDanhMucChiPhiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      id: string
      ten?: string
      ma?: string
      nhom?: string
      mo_ta?: string
      thu_tu?: number
      kich_hoat?: boolean
    }) => {
      const res = await fetch('/api/danh-muc/chi-phi', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi cập nhật danh mục chi phí')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['danh-muc-chi-phi'] })
    },
  })
}

export function useDeleteDanhMucChiPhiMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/danh-muc/chi-phi?id=${id}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || 'Lỗi xóa danh mục chi phí')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['danh-muc-chi-phi'] })
    },
  })
}

// Attendance, Schedule & Leave Queries (đồng bộ realtime nhiều tab/thiết bị)
export function useAttendanceQuery() {
  return useQuery<ChamCong[]>({
    queryKey: ['cham-cong'],
    queryFn: async () => {
      const res = await fetch('/api/collections/cham-cong')
      if (!res.ok) {
        throw new Error('Không tải được dữ liệu chấm công từ máy chủ')
      }
      const data = await res.json()
      if (Array.isArray(data)) {
        setCachedAttendance(data)
        return data
      }
      return getStoredAttendance()
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveAttendanceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (records: ChamCong[]) => {
      await saveAttendance(records)
      return { success: true }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cham-cong'] })
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })
}

export function useScheduleQuery() {
  return useQuery<LichCa[]>({
    queryKey: ['schedule'],
    queryFn: async () => {
      const res = await fetch('/api/schedule')
      if (!res.ok) {
        throw new Error('Không tải được lịch phân ca từ máy chủ')
      }
      const data = await res.json()
      return Array.isArray(data) ? data : []
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}

export function useSaveScheduleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (items: Array<Omit<LichCa, 'id'> & { id?: string }>) => {
      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(items),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Không lưu được lịch phân ca lên máy chủ')
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedule'] })
    },
  })
}

export function useLeaveRequestsQuery() {
  return useQuery<DonNghiPhep[]>({
    queryKey: ['leave-requests'],
    queryFn: async () => {
      const res = await fetch('/api/leave')
      if (!res.ok) {
        throw new Error('Không tải được danh sách đơn nghỉ phép')
      }
      const data = await res.json()
      return Array.isArray(data) ? data : []
    },
    staleTime: 2000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}












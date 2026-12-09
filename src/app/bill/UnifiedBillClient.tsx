'use client'

import { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import {
  Receipt,
  Plus,
  PlusCircle,
  Search,
  RotateCcw,
  CheckCircle2,
  Clock,
  Edit3,
  CreditCard,
  User,
  Trash2,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Save,
  LogOut,
  Wallet,
  ArrowLeft,
  Tag,
  Sparkles,
  Lock,
  Unlock,
  Undo,
  Check,
  FileText,
  ChevronRight,
  Camera,
  Image as ImageIcon,
  AlertTriangle,
  Printer,
} from 'lucide-react'
import { compressImage } from '@/lib/image-utils'
import { allocateBillDiscount } from '@/lib/discount-allocator'
import { tinhHoaHong } from '@/lib/commission-engine'
import { PaymentModal, PaymentItem } from '@/components/bill/PaymentModal'
import { ThermalReceiptModal } from '@/components/bill/ThermalReceiptModal'
import { WebBillForm } from '@/components/bill/WebBillForm'
import { ServiceCatalogModal, SelectedCatalogItem } from '@/components/bill/ServiceCatalogModal'
import { FlatServiceItem, StaffColor, StaffBreakdownItem, getStaffColor } from '@/types/bill-ui.types'
import {
  LineItem,
  ServiceGroup,
  BillData,
  getStoredBills,
  saveStoredBills,
  setCachedBills,
  getStoredVouchers,
  saveStoredVouchers,
  getStoredPermissions,
  defaultPermissions,
  getCurrentUser,
  getStoredCustomers,
  saveOrUpdateCustomer,
  Customer,
  getStoredStaff,
  getStoredServices,
  getStoredServiceGroups,
  generateBillId,
  NhanVien,
  DichVu,
  NhomDichVu,
  addSystemLog,
  loadBills,
  tinhGioKetThucDuKien,
  loadVouchers,
  loadStaff,
} from '@/lib/bill-store'
import { formatVND, parseVND, formatBillTime, cleanStaffName, getStaffShortName, getStaffDisplayName } from '@/lib/format-utils'

import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useQueryClient } from '@tanstack/react-query'
import { useBillsQuery, useSaveBillsMutation, useCustomersQuery, useChotSoQuery, usePermissionsQuery, useStaffQuery } from '@/hooks/use-queries'
import { isClientRecordLocked } from '@/lib/chot-so-utils'

import { useToast } from '@/components/ui/Toast'
async function uploadPendingImages(
  billImages: string[],
  billId: string,
  nhanVienId?: string,
): Promise<string[]> {
  const finalImages: string[] = []
  for (let i = 0; i < billImages.length; i++) {
    const imgStr = billImages[i]
    if (imgStr.startsWith('data:image')) {
      try {
        const res = await fetch(imgStr)
        const blob = await res.blob()
        const fileObj = new File([blob], `photo_${Date.now()}_${i}.jpg`, { type: 'image/jpeg' })
        const formData = new FormData()
        formData.append('file', fileObj)
        formData.append('thu_tu', String(i))
        if (nhanVienId) {
          formData.append('nhan_vien_id', nhanVienId)
        }
        const uploadRes = await fetch(`/api/bills/${billId}/images`, {
          method: 'POST',
          body: formData,
        })
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json()
          if (uploadData.image?.public_url) {
            finalImages.push(uploadData.image.public_url)
          } else if (uploadData.image?.storage_path) {
            finalImages.push(uploadData.image.storage_path)
          }
        } else if (uploadRes.status === 409) {
          break
        } else {
          console.error(`Upload ảnh ${i} thất bại:`, await uploadRes.text())
        }
      } catch (err) {
        console.error(`Upload ảnh ${i} lỗi:`, err)
      }
    } else if (imgStr && (imgStr.startsWith('http') || imgStr.startsWith('/uploads') || !imgStr.startsWith('data:'))) {
      finalImages.push(imgStr)
    }
  }
  return finalImages.slice(0, 5)
}



function UnifiedBillPageContentInner() {
  const [isMounted, setIsMounted] = useState(false)
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const hasHandledParamsRef = useRef(false)
  const { data: serverBills, isLoading: isBillsLoading } = useBillsQuery()
  const saveBillsMutation = useSaveBillsMutation()
  const { data: serverCustomers } = useCustomersQuery()
  const { data: serverPermissions } = usePermissionsQuery()
  const { data: serverStaff } = useStaffQuery()

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const [staffList, setStaffList] = useState<NhanVien[]>([])
  useEffect(() => {
    if (serverStaff && serverStaff.length > 0) {
      setStaffList(serverStaff)
    }
  }, [serverStaff])
  const [serviceCatalog, setServiceCatalog] = useState<DichVu[]>([])
  const [serviceGroups, setServiceGroups] = useState<NhomDichVu[]>([])

  // Main view state: 'LIST' (Table) | 'FORM' (Sub-view Create/Edit)
  const [subView, setSubView] = useState<'LIST' | 'FORM'>('LIST')

  // List View State
  const [bills, setBills] = useState<BillData[]>([])

  useEffect(() => {
    if (serverBills) {
      setBills(serverBills)
    }
  }, [serverBills])

  useEffect(() => {
    if (serverCustomers) {
      setDbCustomers(serverCustomers)
    }
  }, [serverCustomers])

  useEffect(() => {
    if (serverPermissions && typeof serverPermissions === 'object') {
      setPermissions(serverPermissions)
    }
  }, [serverPermissions])

  const saveBills = (updatedBills: BillData[] | BillData) => {
    const items = Array.isArray(updatedBills) ? updatedBills : [updatedBills]
    setBills((prev) => {
      const next = [...prev]
      for (const item of items) {
        const idx = next.findIndex((b) => b.id === item.id)
        if (idx >= 0) {
          next[idx] = item
        } else {
          next.unshift(item)
        }
      }
      return next
    })
    saveBillsMutation.mutate(updatedBills, {
      // VD: bill đã thanh toán không được sửa, bill thuộc kỳ đã chốt sổ...
      onError: (err) => showToast(err instanceof Error ? err.message : 'Lưu hóa đơn thất bại', 'error'),
    })
  }
  const [filterTab, setFilterTab] = useState<'dang_thuc_hien' | 'da_thanh_toan' | 'ALL' | 'da_xoa'>('dang_thuc_hien')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Form Sub-View State
  const [currentUser, setCurrentUserLocal] = useState<any>(null)
  const [activeRole, setActiveRole] = useState<'chu_tiem' | 'le_tan' | 'ky_thuat_vien'>('le_tan')
  const isOwnerOrAdmin = activeRole === 'chu_tiem'
  const [editingBillId, setEditingBillId] = useState<string | null>(null)
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [custDeposit, setCustDeposit] = useState(0)
  const [custVipBalance, setCustVipBalance] = useState(0)
  const [note, setNote] = useState('')
  const [billStatus, setBillStatus] = useState<'dang_thuc_hien' | 'cho_thanh_toan' | 'da_thanh_toan' | 'da_hoan_tien' | 'da_huy'>('dang_thuc_hien')

  const [useDeposit, setUseDeposit] = useState(false)
  const [billDiscountInput, setBillDiscountInput] = useState<number>(0)
  const [discountType, setDiscountType] = useState<'VND' | 'PERCENT'>('VND')

  // Voucher state
  const [voucherCodeInput, setVoucherCodeInput] = useState('')
  const [appliedVoucher, setAppliedVoucher] = useState<{ ma: string; gia_tri: number } | null>(null)

  // Refund state
  const [refundAmount, setRefundAmount] = useState<number>(0)
  const [refundReason, setRefundReason] = useState('')
  const [refundMethod, setRefundMethod] = useState<'tien_mat' | 'chuyen_khoan' | 'the'>('tien_mat')

  // Soft delete state
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [deleteReasonInput, setDeleteReasonInput] = useState('')

  const [groups, setGroups] = useState<ServiceGroup[]>([])
  const [assignedStaffIds, setAssignedStaffIds] = useState<string[]>([])

  // Cập nhật danh sách nhân viên được giao việc cho bill (từ ô Nhân viên và bảng Dịch vụ)
  const handleUpdateAssignedStaff = (newStaffIds: string[]) => {
    setAssignedStaffIds(newStaffIds)
    if (newStaffIds.length > 0) {
      setGroups((prevGroups) => {
        let newGroups = [...prevGroups]
        for (const sid of newStaffIds) {
          const hasGroup = newGroups.some((g) => g.nhan_vien_id === sid)
          if (!hasGroup) {
            const staffObj = staffList.find((s) => s.id === sid)
            const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'
            newGroups.push({
              id: `grp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              nhan_vien_id: sid,
              nhom_dich_vu_id: serviceGroups[0]?.id || 'nhom-nail',
              ten_nhom: `KTV: ${staffName}`,
              isExpanded: true,
              items: [],
            })
          }
        }
        // Giữ các nhóm có items, hoặc nhóm rỗng của các thợ đang được chọn
        newGroups = newGroups.filter((g) => (g.items && g.items.length > 0) || newStaffIds.includes(g.nhan_vien_id))
        return newGroups
      })
    }
  }
  const [activeSearchItemId, setActiveSearchItemId] = useState<string | null>(null)

  // Customer autocomplete states
  const [dbCustomers, setDbCustomers] = useState<Customer[]>([])
  const [activeCustFieldFocus, setActiveCustFieldFocus] = useState<'name' | 'phone' | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDbCustomers(getStoredCustomers())
    }
  }, [subView])

  const matchedCustomers = dbCustomers.filter(c => {
    if (activeCustFieldFocus === 'name') {
      return custName.trim() && c.ho_ten.toLowerCase().includes(custName.toLowerCase())
    }
    if (activeCustFieldFocus === 'phone') {
      return custPhone.trim() && c.sdt.includes(custPhone)
    }
    return false
  })

  // Permissions state
  const [permissions, setPermissions] = useState<Record<string, any>>(defaultPermissions)

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [billPayments, setBillPayments] = useState<PaymentItem[]>([])

  // Thermal Receipt Modal State
  const [thermalPrintBill, setThermalPrintBill] = useState<BillData | null>(null)
  const [isThermalModalOpen, setIsThermalModalOpen] = useState(false)
  const [autoPrintThermal, setAutoPrintThermal] = useState(false)
  const [cashAmount, setCashAmount] = useState<number>(0)
  const [transferAmount, setTransferAmount] = useState<number>(0)
  const [vipCardDeduction, setVipCardDeduction] = useState<number>(0)
  const [billSuccess, setBillSuccess] = useState(false)
  
  // Alert/Toast

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  // Responsive Grid Tiles Service Catalog state
  const [isMobileCatalogOpen, setIsMobileCatalogOpen] = useState(false)
  const [catalogTargetGroupId, setCatalogTargetGroupId] = useState<string | null>(null)
  const [selectedCatalogItems, setSelectedCatalogItems] = useState<{ [serviceId: string]: number }>({})
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('')
  const [catalogSelectedCategory, setCatalogSelectedCategory] = useState('Tất cả')

  // Web Unified Bill States
  const router = useRouter()
  const [selectedStaffIdForNewItem, setSelectedStaffIdForNewItem] = useState<string>('')
  const [webSearchQuery, setWebSearchQuery] = useState('')
  const [webSelectedCategory, setWebSelectedCategory] = useState('Tất cả')
  const [deletedItemBackup, setDeletedItemBackup] = useState<{
    item: LineItem
    staffId: string
    groupId: string
  } | null>(null)
  const undoTimeoutRef = useRef<any>(null)

  // Logic update qty trong catalog modal
  const handleUpdateCatalogItemQty = (serviceId: string, delta: number) => {
    setSelectedCatalogItems((prev) => {
      const current = prev[serviceId] || 0
      const next = current + delta
      const updated = { ...prev }
      if (next <= 0) {
        delete updated[serviceId]
      } else {
        updated[serviceId] = next
      }
      return updated
    })
  }

  // Logic OK confirm từ catalog modal
  const handleConfirmCatalogSelection = () => {
    if (!catalogTargetGroupId) return
    const newItems: LineItem[] = []
    const nowTimeStr = new Date().toISOString()
    
    Object.entries(selectedCatalogItems).forEach(([serviceId, qty]) => {
      const service = serviceCatalog.find(s => s.id === serviceId)
      if (service) {
        newItems.push({
          id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          dich_vu_id: service.id,
          ten_dich_vu: service.ten_dich_vu,
          gia_niem_yet: service.gia_niem_yet,
          gia_thuc_thu: service.gia_niem_yet,
          so_luong: qty,
          added_at: nowTimeStr,
          is_done: false,
          duration_minutes: service.thoi_luong_phut
        })
      }
    })

    if (newItems.length > 0) {
      setGroups(prevGroups => 
        prevGroups.map(g => {
          if (g.id === catalogTargetGroupId) {
            return {
              ...g,
              items: [...g.items, ...newItems]
            }
          }
          return g
        })
      )
      showToast(`Đã thêm ${newItems.length} dịch vụ vào nhóm!`, 'success')
    }

    // Reset states
    setIsMobileCatalogOpen(false)
    setCatalogTargetGroupId(null)
    setSelectedCatalogItems({})
    setCatalogSearchQuery('')
    setCatalogSelectedCategory('Tất cả')
  }

  // Mở catalog modal cho group
  const handleOpenCatalogModal = (groupId: string) => {
    setCatalogTargetGroupId(groupId)
    setSelectedCatalogItems({})
    setCatalogSearchQuery('')
    setCatalogSelectedCategory('Tất cả')
    setIsMobileCatalogOpen(true)
  }

  // THS-004 Audit log state
  const [showAuditModal, setShowAuditModal] = useState(false)
  const [auditEntries, setAuditEntries] = useState<any[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditBillId, setAuditBillId] = useState('')

  const handleShowAuditLog = (billId: string) => {
    setAuditBillId(billId)
    setAuditLoading(true)
    setShowAuditModal(true)

    fetch(`/api/bills/${billId}/audit`)
      .then(res => res.json())
      .then(data => {
        setAuditEntries(Array.isArray(data) ? data : [])
      })
      .catch(() => setAuditEntries([]))
      .finally(() => setAuditLoading(false))
  }

  // THS-080 Bill Photo attachment states
  const [billImages, setBillImages] = useState<string[]>([])
  const [billImageNote, setBillImageNote] = useState<string>('')
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)

  const handleAddBillImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const remainingSlots = 5 - billImages.length
    if (remainingSlots <= 0) {
      showToast('Tối đa chỉ được đính kèm 5 ảnh sản phẩm cho mỗi hóa đơn!', 'error')
      return
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots)

    if (editingBillId) {
      // Bill đã tồn tại: Tải thẳng qua API /api/bills/[id]/images (lưu đĩa + DB table bill_hinh_anh),
      // không gọi saveBills(fullPayload) để tránh bị 409 Conflict kể cả khi Bill đã thanh toán (da_thanh_toan)
      const newlyUploadedUrls: string[] = []
      for (let i = 0; i < filesToUpload.length; i++) {
        try {
          const file = filesToUpload[i]
          const formData = new FormData()
          formData.append('file', file)
          formData.append('thu_tu', String(billImages.length + i))
          if (groups[0]?.nhan_vien_id) {
            formData.append('nhan_vien_id', groups[0].nhan_vien_id)
          }
          const res = await fetch(`/api/bills/${editingBillId}/images`, {
            method: 'POST',
            body: formData,
          })
          if (res.ok) {
            const data = await res.json()
            const url = data.image?.public_url || data.image?.storage_path
            if (url) newlyUploadedUrls.push(url)
          } else {
            const errData = await res.json().catch(() => ({}))
            showToast(errData.error || 'Tải ảnh thất bại', 'error')
          }
        } catch (err) {
          console.error('Upload image error:', err)
          showToast('Lỗi kết nối khi tải ảnh', 'error')
        }
      }

      if (newlyUploadedUrls.length > 0) {
        const updated = [...billImages, ...newlyUploadedUrls].slice(0, 5)
        setBillImages(updated)
        setBills(prev => prev.map(b => b.id === editingBillId ? { ...b, images: updated } : b))
        showToast(`Đã tải ${newlyUploadedUrls.length} ảnh sản phẩm thành công!`, 'success')
      }
    } else {
      // Bill mới chưa lưu: Nén base64 tạm thời trên client, khi Lưu Bill mới upload lên Server
      const newImages: string[] = []
      for (let i = 0; i < filesToUpload.length; i++) {
        try {
          const compressed = await compressImage(filesToUpload[i], 800, 0.7)
          newImages.push(compressed)
        } catch (err) {
          console.error('Image compress error:', err)
        }
      }
      setBillImages(prev => [...prev, ...newImages].slice(0, 5))
    }
  }

  const handleRemoveBillImage = async (indexToRemove: number) => {
    const targetImg = billImages[indexToRemove]
    const updatedImages = billImages.filter((_, idx) => idx !== indexToRemove)
    setBillImages(updatedImages)

    if (editingBillId) {
      try {
        await fetch(`/api/bills/${editingBillId}/images`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_url: targetImg, image_id: targetImg }),
        })
        setBills(prev => prev.map(b => b.id === editingBillId ? { ...b, images: updatedImages } : b))
        showToast('Đã xóa ảnh thành công!', 'success')
      } catch (err) {
        console.error('Delete image error:', err)
      }
    }
  }


  // Load initial data
  useEffect(() => {
    setBills(getStoredBills())
    
    const syncRole = () => {
      const user = getCurrentUser()
      setCurrentUserLocal(user)
      if (user) {
        setActiveRole((user.vai_tro as 'chu_tiem' | 'le_tan' | 'ky_thuat_vien') || 'le_tan')
      }
    }

    const handleBillsUpdate = () => {
      setBills(getStoredBills())
    }
    const handlePermsUpdate = () => {
      setPermissions(getStoredPermissions())
    }

    const syncStaffAndServices = () => {
      setStaffList(getStoredStaff())
      setServiceCatalog(getStoredServices())
      setServiceGroups(getStoredServiceGroups())
    }

    syncRole()
    syncStaffAndServices()
    handlePermsUpdate()

    window.addEventListener('current_user_updated', syncRole)
    window.addEventListener('current_role_updated', syncRole)
    window.addEventListener('storage_bills_updated', handleBillsUpdate)
    window.addEventListener('storage_permissions_updated', handlePermsUpdate)
    window.addEventListener('storage_staff_updated', syncStaffAndServices)
    window.addEventListener('storage_services_updated', syncStaffAndServices)
    
    return () => {
      window.removeEventListener('current_user_updated', syncRole)
      window.removeEventListener('current_role_updated', syncRole)
      window.removeEventListener('storage_bills_updated', handleBillsUpdate)
      window.removeEventListener('storage_permissions_updated', handlePermsUpdate)
      window.removeEventListener('storage_staff_updated', syncStaffAndServices)
      window.removeEventListener('storage_services_updated', syncStaffAndServices)
    }
  }, [])

  const currentPerms = permissions[activeRole] || defaultPermissions[activeRole]

  // Open Form Sub-view for Creating
  const handleOpenCreateForm = () => {
    setEditingBillId(null)
    setCustName('')
    setCustPhone('')
    setCustDeposit(0)
    setCustVipBalance(0)
    setBillStatus('dang_thuc_hien')
    setNote('')
    setRefundAmount(0)
    setRefundReason('')
    setVoucherCodeInput('')
    setAppliedVoucher(null)
    setBillDiscountInput(0)
    setUseDeposit(false)
    setBillImages([])
    setBillImageNote('')
    setBillPayments([])
    setCashAmount(0)
    setTransferAmount(0)
    setWebSearchQuery('')
    setWebSelectedCategory('Tất cả')
    
    // Default group - empty items (Nếu KTV thì gán thợ theo currentUser, Admin thì lấy thợ đầu tiên có thật)
    const currentStaffs = staffList.length > 0 ? staffList : (serverStaff && serverStaff.length > 0 ? serverStaff : getStoredStaff())
    const ktvStaff = (currentStaffs || []).find(s => 
      (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
      (currentUser?.ho_ten && (s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()) || currentUser.ho_ten.toLowerCase().includes(s.ho_ten.toLowerCase())))
    )
    const defaultStaff = (!isOwnerOrAdmin && ktvStaff) ? ktvStaff : (currentStaffs?.[0] || null)
    
    if (defaultStaff) {
      const staffName = getStaffDisplayName(defaultStaff) || 'Thợ'
      setSelectedStaffIdForNewItem(defaultStaff.id)
      setAssignedStaffIds([defaultStaff.id])
      setGroups([
        {
          id: `grp-${Date.now()}`,
          nhan_vien_id: defaultStaff.id,
          nhom_dich_vu_id: 'nhom-nail',
          ten_nhom: `KTV: ${staffName}`,
          isExpanded: true,
          items: []
        }
      ])
    } else {
      setSelectedStaffIdForNewItem('')
      setAssignedStaffIds([])
      setGroups([])
    }
    setSubView('FORM')
  }

  // Open Form Sub-view for Editing (KTV or Reception)
  const handleOpenEditForm = (billId: string, role?: 'le_tan' | 'ky_thuat_vien' | 'chu_tiem') => {
    const target = bills.find((b) => b.id === billId)
    if (!target) return

    // Quyền truy cập: Nhân viên có thể tham gia vào phiếu đang ở trạng thái Lưu nháp / Đang thực hiện
    // Chỉ chặn khi phiếu đã hoàn thành hoặc đã thanh toán
    if (activeRole === 'ky_thuat_vien') {
      const isDraftOrServing = target.status === 'dang_thuc_hien'
      if (!isDraftOrServing) {
        const myStaff = staffList.find(s => 
          (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
          (currentUser?.ho_ten && s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()))
        )
        const isParticipant = (target.groups || []).some(g => {
          const hasServices = g.items && g.items.length > 0
          if (!hasServices) return false
          if (currentUser?.nhan_vien_id && g.nhan_vien_id === currentUser.nhan_vien_id) return true
          if (myStaff && g.nhan_vien_id === myStaff.id) return true
          return false
        })

        if (!isParticipant) {
          showToast('Hóa đơn đã chốt/thanh toán. Bạn không tham gia đơn này nên không thể xem chi tiết!', 'error')
          return
        }
      }
    }

    if (target) {
      setEditingBillId(target.id)
      setCustName(target.customer_name)
      setCustPhone(target.customer_phone)
      setCustDeposit(target.customer_deposit)
      setCustVipBalance(target.customer_vip_balance)
      setGroups(target.groups)
      
      const ktvStaff = staffList.find(s => 
        (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
        (currentUser?.ho_ten && (s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()) || currentUser.ho_ten.toLowerCase().includes(s.ho_ten.toLowerCase())))
      )
      const validStaffIds = new Set((staffList.length > 0 ? staffList : (serverStaff || [])).map(s => s.id))
      const filterNv1 = (id: string) => id !== 'nv-1' || validStaffIds.has('nv-1')

      const staffFromAssigned = (target.assigned_staff_ids || []).filter(filterNv1)
      const staffFromGroups = (target.groups || []).map(g => g.nhan_vien_id).filter(filterNv1)
      const staffFromItems = (target.groups || []).flatMap(g => (g.items || []).map(i => i.nv_ghi_de_id || g.nhan_vien_id)).filter(filterNv1)
      const combinedStaffIds = Array.from(new Set([...staffFromAssigned, ...staffFromGroups, ...staffFromItems]))
      const activeStaff = staffList.filter(s => s.dang_lam_viec !== false)
      const firstActiveId = activeStaff[0]?.id || staffList[0]?.id || ''
      const initialStaffIds = combinedStaffIds.length > 0 ? combinedStaffIds : (firstActiveId ? [firstActiveId] : [])

      const initialStaffId = (!isOwnerOrAdmin && ktvStaff) ? ktvStaff.id : (initialStaffIds[0] || firstActiveId)
      setSelectedStaffIdForNewItem(initialStaffId)
      setAssignedStaffIds(initialStaffIds)

      // Làm sạch groups rỗng nv-1 nếu có
      const cleanGroups = (target.groups || []).filter(g => (g.items && g.items.length > 0) || filterNv1(g.nhan_vien_id))
      setGroups(cleanGroups.length > 0 ? cleanGroups : target.groups)
      setWebSearchQuery('')
      setWebSelectedCategory('Tất cả')
      setBillDiscountInput(target.discount_amount)
      setDiscountType(target.discount_type)
      setUseDeposit(target.use_deposit)
      setBillStatus(target.status)
      setRefundAmount(0)
      setRefundReason(target.refund_reason || '')
      setBillImages([])
      setBillImageNote(target.image_note || '')
      fetch(`/api/bills/${target.id}/images`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.images && d.images.length > 0) {
            const urls = d.images
              .map((i: { public_url?: string; storage_path?: string }) => i.public_url || i.storage_path)
              .filter(Boolean)
              .slice(0, 5)
            setBillImages(urls)
          } else if (target.images && target.images.length > 0) {
            setBillImages(target.images)
          }
        })
        .catch(() => {
          if (target.images && target.images.length > 0) {
            setBillImages(target.images)
          }
        })


      if (target.voucher_code) {
        setAppliedVoucher({ ma: target.voucher_code, gia_tri: target.discount_voucher || 0 })
        setVoucherCodeInput(target.voucher_code)
      } else {
        setAppliedVoucher(null)
        setVoucherCodeInput('')
      }
      if (target.note) setNote(target.note)

      // Nạp danh sách hình thức thanh toán của bill
      let initialPmts: PaymentItem[] = []
      if (target.payments && Array.isArray(target.payments) && target.payments.length > 0) {
        initialPmts = target.payments.map((p) => ({ ...p }))
      } else if (target.status === 'da_thanh_toan') {
        if (target.cash_amount && target.cash_amount > 0) {
          initialPmts.push({ phuong_thuc: 'tien_mat', so_tien: target.cash_amount })
        }
        if (target.transfer_amount && target.transfer_amount > 0) {
          initialPmts.push({ phuong_thuc: 'chuyen_khoan', so_tien: target.transfer_amount })
        }
        if (initialPmts.length === 0) {
          const rawTotal = (target.groups || []).reduce(
            (sum, g) => sum + (g?.items || []).reduce((iSum, i) => iSum + (i.so_luong || 0) * (i.gia_thuc_thu || 0), 0),
            0
          ) - (target.discount_amount || 0) - (target.discount_voucher || 0)
          initialPmts.push({ phuong_thuc: 'tien_mat', so_tien: Math.max(0, rawTotal) })
        }
      }
      setBillPayments(initialPmts)
      const cash = initialPmts.filter((p) => p.phuong_thuc === 'tien_mat').reduce((s, p) => s + (p.so_tien || 0), 0)
      const transfer = initialPmts.filter((p) => p.phuong_thuc === 'chuyen_khoan').reduce((s, p) => s + (p.so_tien || 0), 0)
      setCashAmount(cash)
      setTransferAmount(transfer)

      const user = getCurrentUser()
      const effectiveRole = role || (user?.vai_tro as 'chu_tiem' | 'le_tan' | 'ky_thuat_vien') || activeRole || 'chu_tiem'
      setActiveRole(effectiveRole)
      setSubView('FORM')
    }
  }

  useEffect(() => {
    if (hasHandledParamsRef.current || isBillsLoading) return
    const isNew = searchParams.get('new') === 'true' || searchParams.get('action') === 'new'
    const billIdParam = searchParams.get('id')
    if (isNew) {
      hasHandledParamsRef.current = true
      handleOpenCreateForm()
    } else if (billIdParam && bills.length > 0) {
      hasHandledParamsRef.current = true
      handleOpenEditForm(billIdParam)
    }
  }, [searchParams, isBillsLoading, bills, staffList])

  // Calculations
  const calculateGroupSubtotal = (g: ServiceGroup) => {
    return (g?.items || []).reduce((sum, item) => sum + (item.so_luong || 0) * (item.gia_thuc_thu || 0), 0)
  }

  const grandSubtotal = (groups || []).reduce((sum, g) => sum + calculateGroupSubtotal(g), 0)

  const safeDiscountInput = Number.isFinite(billDiscountInput) ? Math.max(0, billDiscountInput) : 0

  const calculatedDiscount =
    discountType === 'PERCENT'
      ? Math.round((grandSubtotal * safeDiscountInput) / 100)
      : safeDiscountInput

  const voucherDiscount = appliedVoucher ? (appliedVoucher.gia_tri || 0) : 0
  const depositDeduction = useDeposit ? Math.min(custDeposit || 0, Math.max(0, grandSubtotal - calculatedDiscount - voucherDiscount)) : 0
  
  // Total logic with voucher and refund deduction
  const finalBillTotal = Math.max(0, grandSubtotal - calculatedDiscount - voucherDiscount - depositDeduction)

  const currentEditingBillObj = editingBillId ? bills.find(b => b.id === editingBillId) : null
  const recordedPaymentsSum = (currentEditingBillObj?.payments || [])?.reduce((sum: number, p: any) => sum + (p.so_tien || 0), 0)
  
  const currentPaidAmount = billStatus === 'da_thanh_toan'
    ? (recordedPaymentsSum > 0 ? recordedPaymentsSum : (cashAmount + transferAmount > 0 ? cashAmount + transferAmount : finalBillTotal))
    : (cashAmount + transferAmount)

  const remainingBalance = Math.max(0, finalBillTotal - currentPaidAmount)

  const groupAllocationInput = (groups || []).map((g) => ({
    id: g.id,
    tong_phu: calculateGroupSubtotal(g),
  }))

  const allocatedResults = allocateBillDiscount(groupAllocationInput, calculatedDiscount + voucherDiscount)

  // ============================================================================
  // FLATTENED SERVICE LIST (DANH SÁCH DỊCH VỤ PHẲNG) & BREAKDOWN
  // ============================================================================
  const flatServices = useMemo<FlatServiceItem[]>(() => {
    const list: FlatServiceItem[] = []
    groups.forEach((g) => {
      const staff = staffList.find((s) => s.id === g.nhan_vien_id)
      const staffFullName = cleanStaffName(staff?.ho_ten) || 'Nhân viên'
      const staffShortName = getStaffDisplayName(staff, 'Thợ')
      const color = getStaffColor(g.nhan_vien_id, staffFullName)
      const groupFromCatalog = serviceGroups.find(sg => sg.id === g.nhom_dich_vu_id)
      const groupDefaultName = groupFromCatalog?.ten_nhom || g.ten_nhom.replace(/^.*?-\s*/, '') || 'Dịch vụ'

      g.items.forEach((item) => {
        const itemGroupName = item.nhom_dich_vu_ten || serviceGroups.find(sg => sg.id === item.nhom_dich_vu_id)?.ten_nhom || groupDefaultName
        list.push({
          groupId: g.id,
          itemId: item.id,
          nhan_vien_id: g.nhan_vien_id,
          nhan_vien_name: staffShortName,
          nhan_vien_color: color,
          nhom_dich_vu_id: item.nhom_dich_vu_id || g.nhom_dich_vu_id,
          ten_nhom_dv: itemGroupName,
          dich_vu_id: item.dich_vu_id,
          ten_dich_vu: item.ten_dich_vu,
          gia_thuc_thu: item.gia_thuc_thu,
          gia_niem_yet: item.gia_niem_yet || item.gia_thuc_thu,
          so_luong: item.so_luong,
          giam_gia_phan_tram: item.giam_gia_phan_tram || 0,
          is_done: !!item.is_done,
          completed_at: item.completed_at || g.completed_at,
          duration_minutes: item.duration_minutes,
        })
      })
    })
    return list
  }, [groups, staffList, serviceGroups])

  const totalServicesCount = flatServices.reduce((sum, item) => sum + item.so_luong, 0)
  const uniqueStaffIds = Array.from(new Set(groups.filter(g => g.items.length > 0).map(g => g.nhan_vien_id)))
  const uniqueStaffCount = uniqueStaffIds.length

  const staffBreakdown = useMemo(() => {
    return uniqueStaffIds.map(staffId => {
      const staffObj = staffList.find(s => s.id === staffId)
      const staffFullName = cleanStaffName(staffObj?.ho_ten) || 'Nhân viên'
      const staffShortName = getStaffDisplayName(staffObj, 'Thợ')
      const color = getStaffColor(staffId, staffFullName)

      const staffGroups = groups.filter(g => g.nhan_vien_id === staffId)
      const staffItems = staffGroups.flatMap(g => g.items)
      const staffSubtotal = staffItems.reduce((sum, i) => sum + (i.gia_thuc_thu * i.so_luong), 0)
      const staffCommission = staffGroups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)

      // Tính tổng theo từng nhóm dịch vụ của thợ này trong đơn
      const groupMap = new Map<string, { groupId: string; groupName: string; itemsCount: number; subtotal: number; commission: number }>()
      for (const g of staffGroups) {
        for (const item of g.items) {
          const nhomId = item.nhom_dich_vu_id || g.nhom_dich_vu_id || 'nhom-khac'
          const nhomObj = serviceGroups.find(sg => sg.id === nhomId)
          const nhomName = nhomObj?.ten_nhom || item.nhom_dich_vu_ten || 'Khác'
          const itemSubtotal = (item.gia_thuc_thu ?? item.gia_niem_yet ?? 0) * (item.so_luong || 1)

          const existing = groupMap.get(nhomId)
          if (existing) {
            existing.itemsCount += item.so_luong || 1
            existing.subtotal += itemSubtotal
          } else {
            groupMap.set(nhomId, {
              groupId: nhomId,
              groupName: nhomName,
              itemsCount: item.so_luong || 1,
              subtotal: itemSubtotal,
              commission: 0,
            })
          }
        }
      }
      const groupBreakdown = Array.from(groupMap.values())

      return {
        staffId,
        staffFullName,
        staffShortName,
        color,
        itemsCount: staffItems.reduce((s, i) => s + i.so_luong, 0),
        services: staffItems,
        subtotal: staffSubtotal,
        commission: staffCommission,
        groupBreakdown,
      }
    })
  }, [uniqueStaffIds, groups, staffList, serviceGroups])

  // Phân tích "tên + giá" (ví dụ "gel 150" -> name: "gel", price: 150000)
  const customServiceParsed = useMemo(() => {
    const trimmed = webSearchQuery.trim()
    if (!trimmed) return null
    const match = trimmed.match(/^(.+?)\s+(\d+)(k|K|000)?$/)
    if (match) {
      const name = match[1].trim()
      let num = parseInt(match[2], 10)
      if (match[3]?.toLowerCase() === 'k' || num < 1000) {
        num = num * 1000
      }
      return { name, price: num }
    }
    return null
  }, [webSearchQuery])

  // Chip Hay dùng
  const popularServices = useMemo(() => {
    return serviceCatalog.filter(s => !s.da_xoa).slice(0, 8)
  }, [serviceCatalog])

  const webCategories = useMemo(() => {
    return ['Tất cả', ...serviceGroups.map(g => g.ten_nhom)]
  }, [serviceGroups])

  const filteredWebServices = useMemo(() => {
    return serviceCatalog.filter(service => {
      if (service.da_xoa) return false
      const matchesSearch = service.ten_dich_vu.toLowerCase().includes(webSearchQuery.toLowerCase())
      const serviceGroup = serviceGroups.find(g => g.id === service.nhom_dich_vu_id)
      const categoryName = serviceGroup ? serviceGroup.ten_nhom : 'Khác'
      const matchesCategory = webSelectedCategory === 'Tất cả' || categoryName === webSelectedCategory
      return matchesSearch && matchesCategory
    })
  }, [serviceCatalog, serviceGroups, webSearchQuery, webSelectedCategory])

  // Thêm dịch vụ vào bill phẳng
  const handleAddServiceToBill = (
    service: { id: string; ten_dich_vu: string; gia_niem_yet: number; thoi_luong_phut?: number; nhom_dich_vu_id?: string },
    targetStaffId?: string,
    targetGroupId?: string,
    quantityToAdd: number = 1
  ) => {
    const qty = Math.max(1, quantityToAdd || 1)
    const staffId = targetStaffId || selectedStaffIdForNewItem || (activeRole === 'ky_thuat_vien' ? (currentUser?.nhan_vien_id || staffList[0]?.id) : (staffList[0]?.id || ''))
    const staffObj = staffList.find(s => s.id === staffId)
    const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'

    const nhomId = targetGroupId || service.nhom_dich_vu_id || 'nhom-nail'
    const nhomObj = serviceGroups.find(sg => sg.id === nhomId)
    const nhomName = nhomObj?.ten_nhom || 'Dịch vụ'

    setGroups(prevGroups => {
      // Tìm nhóm theo CẢ THỢ VÀ NHÓM DỊCH VỤ (Một nhân viên có thể làm nhiều nhóm dịch vụ)
      let existingGroupIdx = prevGroups.findIndex(g => g.nhan_vien_id === staffId && g.nhom_dich_vu_id === nhomId)
      let newGroups = [...prevGroups]

      if (existingGroupIdx === -1) {
        const newGroup: ServiceGroup = {
          id: `grp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          nhan_vien_id: staffId,
          nhom_dich_vu_id: nhomId,
          ten_nhom: `${staffName} - ${nhomName}`,
          isExpanded: true,
          items: []
        }
        newGroups.push(newGroup)
        existingGroupIdx = newGroups.length - 1
      }

      const targetGroup = { ...newGroups[existingGroupIdx] }
      // Nếu cùng dịch vụ + cùng nhân viên + cùng nhóm: TĂNG SỐ LƯỢNG
      const existingItemIdx = targetGroup.items.findIndex(
        i => i.dich_vu_id === service.id && service.id !== 'custom' && !service.id.startsWith('custom-')
      )

      if (existingItemIdx >= 0) {
        const updatedItems = [...targetGroup.items]
        updatedItems[existingItemIdx] = {
          ...updatedItems[existingItemIdx],
          so_luong: updatedItems[existingItemIdx].so_luong + qty
        }
        targetGroup.items = updatedItems
      } else {
        const newItem: LineItem = {
          id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          dich_vu_id: service.id,
          ten_dich_vu: service.ten_dich_vu,
          gia_niem_yet: service.gia_niem_yet,
          gia_thuc_thu: service.gia_niem_yet,
          so_luong: qty,
          giam_gia_phan_tram: 0,
          nhom_dich_vu_id: nhomId,
          nhom_dich_vu_ten: nhomName,
          is_done: false,
          duration_minutes: service.thoi_luong_phut || 30
        }
        targetGroup.items = [...targetGroup.items, newItem]
      }

      newGroups[existingGroupIdx] = targetGroup
      return newGroups
    })

    showToast(`Đã thêm: ${service.ten_dich_vu}${qty > 1 ? ` (×${qty})` : ''} (${staffName} • ${nhomName})`, 'success')
  }

  // Đổi KTV thực hiện dòng dịch vụ
  const handleChangeItemStaff = (groupId: string, itemId: string, newStaffId: string) => {
    setGroups(prevGroups => {
      let newGroups = [...prevGroups]
      const srcGroupIdx = newGroups.findIndex(g => g.id === groupId)
      if (srcGroupIdx === -1) return prevGroups

      const srcGroup = { ...newGroups[srcGroupIdx] }
      const itemIdx = srcGroup.items.findIndex(i => i.id === itemId)
      if (itemIdx === -1) return prevGroups

      const currentItem = { ...srcGroup.items[itemIdx] }
      if (newStaffId === srcGroup.nhan_vien_id) return prevGroups

      srcGroup.items = srcGroup.items.filter(i => i.id !== itemId)
      newGroups[srcGroupIdx] = srcGroup

      let destGroupIdx = newGroups.findIndex(g => g.nhan_vien_id === newStaffId)
      if (destGroupIdx === -1) {
        const staffObj = staffList.find(s => s.id === newStaffId)
        const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'
        newGroups.push({
          id: `grp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          nhan_vien_id: newStaffId,
          nhom_dich_vu_id: srcGroup.nhom_dich_vu_id || 'nhom-nail',
          ten_nhom: `KTV: ${staffName}`,
          isExpanded: true,
          items: [currentItem]
        })
      } else {
        const destGroup = { ...newGroups[destGroupIdx] }
        destGroup.items = [...destGroup.items, currentItem]
        newGroups[destGroupIdx] = destGroup
      }

      return newGroups
    })
  }

  // Gán thợ vào hóa đơn (dành cho Admin / Thu ngân giao việc cho nhân viên)
  const handleAssignStaffToBill = (targetStaffId: string) => {
    if (!targetStaffId) return
    setSelectedStaffIdForNewItem(targetStaffId)
    const staffObj = staffList.find(s => s.id === targetStaffId)
    const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'

    setGroups(prevGroups => {
      const totalItems = prevGroups.reduce((sum, g) => sum + (g.items?.length || 0), 0)
      if (totalItems === 0) {
        return [
          {
            id: prevGroups[0]?.id || `grp-${Date.now()}`,
            nhan_vien_id: targetStaffId,
            nhom_dich_vu_id: prevGroups[0]?.nhom_dich_vu_id || 'nhom-nail',
            ten_nhom: `KTV: ${staffName}`,
            isExpanded: true,
            items: []
          }
        ]
      }

      const uniquePrevStaff = Array.from(new Set(prevGroups.map(g => g.nhan_vien_id)))
      if (uniquePrevStaff.length <= 1) {
        return prevGroups.map(g => ({
          ...g,
          nhan_vien_id: targetStaffId,
          ten_nhom: (g.ten_nhom.includes('Phân vùng:') || g.ten_nhom.includes('KTV:')) ? `KTV: ${staffName}` : g.ten_nhom
        }))
      }

      const hasGroup = prevGroups.some(g => g.nhan_vien_id === targetStaffId)
      if (!hasGroup) {
        return [
          ...prevGroups,
          {
            id: `grp-${Date.now()}`,
            nhan_vien_id: targetStaffId,
            nhom_dich_vu_id: 'nhom-nail',
            ten_nhom: `KTV: ${staffName}`,
            isExpanded: true,
            items: []
          }
        ]
      }

      return prevGroups
    })
  }

  // Đánh dấu xong (Done) từng dòng dịch vụ kèm timestamp hoàn thành
  // Cập nhật số lượng
  const handleUpdateItemQty = (groupId: string, itemId: string, delta: number) => {
    setGroups(prevGroups =>
      prevGroups.map(g => {
        if (g.id === groupId) {
          return {
            ...g,
            items: g.items.map(i => {
              if (i.id === itemId) {
                const nextQty = Math.max(1, (i.so_luong || 1) + delta)
                return { ...i, so_luong: nextQty }
              }
              return i
            })
          }
        }
        return g
      })
    )
  }

  // Cập nhật giá
  const handleUpdateItemPrice = (groupId: string, itemId: string, newPrice: number) => {
    const safePrice = Math.max(0, newPrice)
    setGroups(prevGroups =>
      prevGroups.map(g => {
        if (g.id === groupId) {
          return {
            ...g,
            items: g.items.map(i => {
              if (i.id === itemId) {
                const discount = i.giam_gia_phan_tram || 0
                const finalPrice = Math.round(safePrice * (1 - discount / 100))
                return {
                  ...i,
                  gia_niem_yet: safePrice,
                  gia_thuc_thu: finalPrice
                }
              }
              return i
            })
          }
        }
        return g
      })
    )
  }

  // Cập nhật % giảm giá cho dòng dịch vụ (0 - 100%)
  const handleUpdateItemDiscountPercent = (groupId: string, itemId: string, discountPercent: number) => {
    const clampedPercent = Math.max(0, Math.min(100, Math.round(discountPercent) || 0))
    setGroups(prevGroups =>
      prevGroups.map(g => {
        if (g.id !== groupId) return g
        return {
          ...g,
          items: g.items.map(item => {
            if (item.id !== itemId) return item
            const basePrice = item.gia_niem_yet || item.gia_thuc_thu || 0
            const newPrice = Math.round(basePrice * (1 - clampedPercent / 100))
            return {
              ...item,
              gia_niem_yet: basePrice,
              giam_gia_phan_tram: clampedPercent,
              gia_thuc_thu: newPrice,
            }
          })
        }
      })
    )
  }

  // Xóa dòng dịch vụ kèm sao lưu Hoàn tác
  const handleRemoveFlatItem = (groupId: string, itemId: string) => {
    const targetGroup = groups.find(g => g.id === groupId)
    const targetItem = targetGroup?.items.find(i => i.id === itemId)
    if (!targetGroup || !targetItem) return

    setDeletedItemBackup({
      item: targetItem,
      staffId: targetGroup.nhan_vien_id,
      groupId: groupId
    })

    setGroups(prevGroups =>
      prevGroups.map(g => {
        if (g.id === groupId) {
          return { ...g, items: g.items.filter(i => i.id !== itemId) }
        }
        return g
      })
    )

    if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current)
    undoTimeoutRef.current = setTimeout(() => {
      setDeletedItemBackup(null)
    }, 6000)
  }

  // Hoàn tác
  const handleUndoDelete = () => {
    if (!deletedItemBackup) return

    setGroups(prevGroups => {
      let newGroups = [...prevGroups]
      let targetGroupIdx = newGroups.findIndex(g => g.nhan_vien_id === deletedItemBackup.staffId)
      if (targetGroupIdx === -1) {
        const staffObj = staffList.find(s => s.id === deletedItemBackup.staffId)
        const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'
        newGroups.push({
          id: deletedItemBackup.groupId,
          nhan_vien_id: deletedItemBackup.staffId,
          nhom_dich_vu_id: 'nhom-nail',
          ten_nhom: `KTV: ${staffName}`,
          isExpanded: true,
          items: [deletedItemBackup.item]
        })
      } else {
        const targetGroup = { ...newGroups[targetGroupIdx] }
        targetGroup.items = [...targetGroup.items, deletedItemBackup.item]
        newGroups[targetGroupIdx] = targetGroup
      }
      return newGroups
    })

    setDeletedItemBackup(null)
    showToast('Đã hoàn tác dịch vụ vừa xóa!', 'success')
  }


  // IMPLICIT TIMESTAMP CAPTURE ON ADDING SERVICE ITEM
  const handleAddItem = (groupId: string) => {
    const nowTimeStr = new Date().toISOString()

    setGroups(
      groups.map((g) => {
        if (g.id === groupId) {
          const newItem: LineItem = {
            id: `item-${Date.now()}`,
            dich_vu_id: '',
            ten_dich_vu: '',
            gia_niem_yet: 0,
            gia_thuc_thu: 0,
            so_luong: 1,
            added_at: nowTimeStr,
            is_done: false,
          }
          return { ...g, items: [...g.items, newItem] }
        }
        return g
      })
    )
  }

  const handleUpdateItemMulti = (groupId: string, itemId: string, updates: Partial<LineItem>) => {
    setGroups(
      groups.map((g) => {
        if (g.id === groupId) {
          return {
            ...g,
            items: g.items.map((i) => {
              if (i.id === itemId) {
                return { ...i, ...updates }
              }
              return i
            }),
          }
        }
        return g
      })
    )
  }

  const handleUpdateItem = (
    groupId: string,
    itemId: string,
    field: keyof LineItem,
    value: any
  ) => {
    setGroups(
      groups.map((g) => {
        if (g.id === groupId) {
          const newItems = g.items.map((item) => {
            if (item.id === itemId) {
              return { ...item, [field]: value }
            }
            return item
          })
          return { ...g, items: newItems }
        }
        return g
      })
    )
  }

  const handleRemoveItem = (groupId: string, itemId: string) => {
    setGroups(
      groups.map((g) => {
        if (g.id === groupId) {
          return { ...g, items: g.items.filter((i) => i.id !== itemId) }
        }
        return g
      })
    )
  }

  const handleAddGroup = () => {
    const activeStaff = staffList.filter(s => s.dang_lam_viec !== false)
    const defaultStaff = activeStaff[0] || staffList[0] || null
    const staffName = defaultStaff ? getStaffDisplayName(defaultStaff) : 'Thợ'
    
    const newG: ServiceGroup = {
      id: `grp-${Date.now()}`,
      nhan_vien_id: defaultStaff?.id || '',
      nhom_dich_vu_id: serviceGroups[0]?.id || 'nhom-nail',
      ten_nhom: `KTV: ${staffName}`,
      isExpanded: true,
      items: [],
    }
    setGroups([...groups, newG])
  }

  // Voucher apply logic
  const handleApplyVoucher = async () => {
    const code = voucherCodeInput.trim().toUpperCase()
    if (!code) {
      showToast('Vui lòng nhập mã voucher!', 'error')
      return
    }

    // Kiểm tra trên dữ liệu mới nhất của server (voucher có thể vừa được dùng ở máy khác)
    const vouchers = await loadVouchers()
    const target = vouchers.find(v => v.ma.toUpperCase() === code)

    if (!target) {
      showToast('Mã voucher không hợp lệ!', 'error')
      return
    }

    // Đã dùng cho bill khác thì chặn; dùng cho chính bill đang sửa thì vẫn cho
    if (target.ngay_su_dung && target.bill_id !== editingBillId) {
      showToast(`Voucher này đã được sử dụng cho Bill ${target.bill_id}!`, 'error')
      return
    }

    setAppliedVoucher({ ma: target.ma, gia_tri: target.gia_tri })
    showToast(`Áp dụng voucher ${target.ma} thành công. Giảm -${target.gia_tri.toLocaleString()} đ!`, 'success')
  }

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null)
    setVoucherCodeInput('')
    showToast('Đã hủy áp dụng voucher.', 'info')
  }

  // SAVE DRAFT Handler
  const handleSaveDraft = async () => {
    const nowTimeStr = new Date().toISOString()
    const newId = editingBillId || generateBillId()

    // Calculate Commission snapshots for saving
    // Tỷ lệ hoa hồng lấy từ danh sách nhân viên thật — chưa tải xong thì tải trước (tránh rơi về mặc định 40%)
    const staffNow = staffList.length > 0 ? staffList : await loadStaff()
    const validStaffIds = new Set(staffNow.map(s => s.id))
    const filterNv1 = (id: string) => id !== 'nv-1' || validStaffIds.has('nv-1')

    // Danh sách tất cả thợ tham gia phục vụ: từ assignedStaffIds + thợ trong groups + thợ trong các items (remove duplicate & lọc nv-1 rác)
    const staffInItems = groups.flatMap((g) => (g.items || []).map((i) => i.nv_ghi_de_id || g.nhan_vien_id)).filter(Boolean)
    const allServingStaffIds = Array.from(new Set([...assignedStaffIds, ...groups.map((g) => g.nhan_vien_id), ...staffInItems])).filter(Boolean).filter(filterNv1)

    // Loại bỏ nhóm rỗng nv-1
    let groupsToSave = groups.filter((g) => (g.items && g.items.length > 0) || filterNv1(g.nhan_vien_id))
    // Đảm bảo mỗi thợ trong allServingStaffIds đều có ít nhất 1 group để lưu vào DB
    for (const staffId of allServingStaffIds) {
      const hasGroup = groupsToSave.some((g) => g.nhan_vien_id === staffId)
      if (!hasGroup) {
        const staffObj = staffNow.find((s) => s.id === staffId)
        const staffName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'
        groupsToSave.push({
          id: `grp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          nhan_vien_id: staffId,
          nhom_dich_vu_id: serviceGroups[0]?.id || 'nhom-nail',
          ten_nhom: `KTV: ${staffName}`,
          isExpanded: true,
          items: [],
        })
      }
    }
    // Giữ các nhóm có items, hoặc nhóm rỗng của các thợ đang được chọn
    groupsToSave = groupsToSave.filter((g) => (g.items && g.items.length > 0) || allServingStaffIds.includes(g.nhan_vien_id))

    // Xác định KTV đang thực hiện thao tác Lưu (nếu là vai trò KTV):
    const currentStaffObj = (staffNow || []).find(s => 
      (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
      (currentUser?.ho_ten && (s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()) || currentUser.ho_ten.toLowerCase().includes(s.ho_ten.toLowerCase())))
    )
    const currentKtvId = (!isOwnerOrAdmin && currentStaffObj) ? currentStaffObj.id : null

    const savedGroups = groupsToSave.map(g => {
      const gSub = calculateGroupSubtotal(g)
      const alloc = allocatedResults.find((a) => a.id === g.id)
      const gDiscount = alloc ? alloc.giam_gia_phan_bo : 0
      const gSubAfterDiscount = alloc ? alloc.tong_phu_sau_giam : gSub

      // Fetch staff default rate
      const staffObj = staffNow.find(st => st.id === g.nhan_vien_id)
      const defaultRate = staffObj ? staffObj.ty_le_hh_mac_dinh : 0.40

      const commResult = tinhHoaHong({
        id: g.id,
        nhan_vien_id: g.nhan_vien_id,
        nhom_dich_vu_id: g.nhom_dich_vu_id,
        tong_phu_sau_giam: gSubAfterDiscount,
        ty_le_hh_nhan_vien: defaultRate,
        line_items: g.items,
      })

      // Cập nhật thời gian khi nhấn nút Lưu:
      // Trong trường hợp 1 nhân viên làm nhiều nhóm dịch vụ, tất cả nhóm dịch vụ đều chung thời gian bấm nút Lưu
      const shouldStampTime = currentKtvId
        ? g.nhan_vien_id === currentKtvId
        : true

      const groupCompletedAt = shouldStampTime ? nowTimeStr : (g.completed_at || nowTimeStr)

      const updatedItems = (g.items || []).map(i => ({
        ...i,
        completed_at: shouldStampTime ? nowTimeStr : (i.completed_at || groupCompletedAt),
      }))

      return {
        ...g,
        completed_at: groupCompletedAt,
        items: updatedItems,
        tong_phu: gSub,
        giam_gia_phan_bo: gDiscount,
        hoa_hong: commResult.total_commission_group_staff,
        ty_le_hh_snapshot: commResult.effective_rate,
      }
    })

    const cleanFinalImages = await uploadPendingImages(billImages, newId, savedGroups[0]?.nhan_vien_id)

    const activePayments = billPayments.length > 0
      ? billPayments
      : (editingBillId ? bills.find((b) => b.id === editingBillId)?.payments : undefined)
    const activeCash = (activePayments || []).filter((p) => p.phuong_thuc === 'tien_mat').reduce((s, p) => s + Number(p.so_tien || 0), 0)
    const activeTransfer = (activePayments || []).filter((p) => p.phuong_thuc === 'chuyen_khoan').reduce((s, p) => s + Number(p.so_tien || 0), 0)

    const updatedBillObj: BillData = {
      id: newId,
      customer_name: custName.trim() || 'Khách lẻ',
      customer_phone: custPhone,
      customer_deposit: custDeposit,
      customer_vip_balance: custVipBalance,
      groups: savedGroups,
      discount_amount: billDiscountInput,
      discount_type: discountType,
      use_deposit: useDeposit,
      status: billStatus,
      created_at: editingBillId ? (bills.find(b => b.id === editingBillId)?.created_at || new Date().toISOString()) : new Date().toISOString(),
      updated_at: nowTimeStr,
      last_service_added_at: nowTimeStr,
      estimated_end_time: tinhGioKetThucDuKien(savedGroups, serviceCatalog),
      created_by: (editingBillId && bills.find(b => b.id === editingBillId)?.created_by) || currentUser?.ho_ten || 'Lễ tân',
      note,
      voucher_code: appliedVoucher?.ma,
      discount_voucher: appliedVoucher?.gia_tri,
      images: cleanFinalImages,
      image_note: billImageNote,
      payments: activePayments,
      cash_amount: activeCash,
      transfer_amount: activeTransfer,
      assigned_staff_ids: allServingStaffIds,
    }



    let updatedBills = [...bills]
    if (editingBillId) {
      updatedBills = bills.map((b) => (b.id === editingBillId ? updatedBillObj : b))
    } else {
      updatedBills = [updatedBillObj, ...bills]
    }

    // Lưu nháp: chỉ tạo/cập nhật thông tin khách, chưa tính lượt ghé / chi tiêu (tính khi thanh toán)
    await saveOrUpdateCustomer(custName, custPhone, 0)
    saveBills(updatedBills)
    showToast(`Đã lưu hóa đơn ${newId} thành công!`)
    setSubView('LIST')
  }

  // CONFIRM PAYMENT Handler
  const handleConfirmPaymentSuccessWithPayments = async (payments: PaymentItem[]) => {
    const newId = editingBillId || generateBillId()
    const nowTimeStr = new Date().toISOString()

    const existingBill = bills.find((b) => b.id === newId)
    const wasAlreadyPaid = existingBill?.status === 'da_thanh_toan' || billStatus === 'da_thanh_toan'

    const calculatedCash = payments.filter((p) => p.phuong_thuc === 'tien_mat').reduce((s, p) => s + Number(p.so_tien || 0), 0)
    const calculatedTransfer = payments.filter((p) => p.phuong_thuc === 'chuyen_khoan').reduce((s, p) => s + Number(p.so_tien || 0), 0)

    let savedGroups = groups
    let finalAssignedStaffIds = assignedStaffIds
    let cleanFinalImages = billImages

    try {
      if (!wasAlreadyPaid) {
        // Calculate Commission snapshots for saving khi thanh toán lần đầu
        const staffNow = staffList.length > 0 ? staffList : await loadStaff()
        const validStaffIds = new Set(staffNow.map(s => s.id))
        const filterNv1 = (id: string) => id !== 'nv-1' || validStaffIds.has('nv-1')

        const validGroups = groups.filter(g => g.items && g.items.length > 0)
        let groupsToSave = validGroups.length > 0 ? validGroups : groups

        const actualStaffInItems = validGroups.flatMap((g) => [g.nhan_vien_id, ...(g.items || []).map((i) => i.nv_ghi_de_id || g.nhan_vien_id)]).filter(Boolean)
        const actualStaffIds = Array.from(new Set(actualStaffInItems)).filter(filterNv1)
        finalAssignedStaffIds = actualStaffIds.length > 0
          ? actualStaffIds
          : (assignedStaffIds.length > 0 ? assignedStaffIds.filter(filterNv1) : groupsToSave.map((g) => g.nhan_vien_id).filter(filterNv1))

        if (validGroups.length === 0 && groupsToSave.length > 0) {
          const targetStaff = finalAssignedStaffIds[0] || selectedStaffIdForNewItem || groupsToSave[0]?.nhan_vien_id || staffNow[0]?.id
          if (targetStaff) {
            groupsToSave = groupsToSave.map(g => ({
              ...g,
              nhan_vien_id: targetStaff
            }))
          }
        }
        // Xác định KTV đang thực hiện thao tác Lưu (nếu là vai trò KTV):
        const currentStaffObj = (staffNow || []).find(s => 
          (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
          (currentUser?.ho_ten && (s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()) || currentUser.ho_ten.toLowerCase().includes(s.ho_ten.toLowerCase())))
        )
        const currentKtvId = (!isOwnerOrAdmin && currentStaffObj) ? currentStaffObj.id : null

        savedGroups = groupsToSave.map(g => {
          const gSub = calculateGroupSubtotal(g)
          const alloc = allocatedResults.find((a) => a.id === g.id)
          const gDiscount = alloc ? alloc.giam_gia_phan_bo : 0
          const gSubAfterDiscount = alloc ? alloc.tong_phu_sau_giam : gSub

          const staffObj = staffNow.find(st => st.id === g.nhan_vien_id)
          const defaultRate = staffObj ? staffObj.ty_le_hh_mac_dinh : 0.40

          const commResult = tinhHoaHong({
            id: g.id,
            nhan_vien_id: g.nhan_vien_id,
            nhom_dich_vu_id: g.nhom_dich_vu_id,
            tong_phu_sau_giam: gSubAfterDiscount,
            ty_le_hh_nhan_vien: defaultRate,
            line_items: g.items,
          })

          const shouldStampTime = currentKtvId ? g.nhan_vien_id === currentKtvId : true
          const groupCompletedAt = shouldStampTime ? nowTimeStr : (g.completed_at || nowTimeStr)
          const updatedItems = (g.items || []).map(i => ({
            ...i,
            completed_at: shouldStampTime ? nowTimeStr : (i.completed_at || groupCompletedAt),
          }))

          return {
            ...g,
            completed_at: groupCompletedAt,
            items: updatedItems,
            tong_phu: gSub,
            giam_gia_phan_bo: gDiscount,
            hoa_hong: commResult.total_commission_group_staff,
            ty_le_hh_snapshot: commResult.effective_rate,
          }
        })

        cleanFinalImages = await uploadPendingImages(billImages, newId, savedGroups[0]?.nhan_vien_id)
      } else {
        // Đổi hình thức thanh toán cho bill đã chốt: GIỮ NGUYÊN 100% nhóm dịch vụ, hoa hồng, ảnh và thợ gốc
        savedGroups = existingBill?.groups || groups
        finalAssignedStaffIds = existingBill?.assigned_staff_ids || assignedStaffIds
        cleanFinalImages = existingBill?.images || billImages
      }

      setBillPayments(payments)
      setCashAmount(calculatedCash)
      setTransferAmount(calculatedTransfer)

      const updatedBillObj: BillData & { payments?: PaymentItem[] } = {
        id: newId,
        customer_name: (wasAlreadyPaid && existingBill?.customer_name) ? existingBill.customer_name : custName,
        customer_phone: (wasAlreadyPaid && existingBill?.customer_phone) ? existingBill.customer_phone : custPhone,
        customer_deposit: (wasAlreadyPaid && existingBill?.customer_deposit !== undefined) ? existingBill.customer_deposit : custDeposit,
        customer_vip_balance: (wasAlreadyPaid && existingBill?.customer_vip_balance !== undefined) ? existingBill.customer_vip_balance : custVipBalance,
        groups: savedGroups,
        discount_amount: (wasAlreadyPaid && existingBill?.discount_amount !== undefined) ? existingBill.discount_amount : billDiscountInput,
        discount_type: (wasAlreadyPaid && existingBill?.discount_type) ? existingBill.discount_type : discountType,
        use_deposit: (wasAlreadyPaid && existingBill?.use_deposit !== undefined) ? existingBill.use_deposit : useDeposit,
        status: 'da_thanh_toan',
        created_at: editingBillId ? (bills.find(b => b.id === editingBillId)?.created_at || nowTimeStr) : nowTimeStr,
        updated_at: nowTimeStr,
        last_service_added_at: (wasAlreadyPaid && existingBill?.last_service_added_at) ? existingBill.last_service_added_at : nowTimeStr,
        created_by: (editingBillId && bills.find(b => b.id === editingBillId)?.created_by) || currentUser?.ho_ten || 'Lễ tân',
        note: note || (existingBill?.note || ''),
        voucher_code: (wasAlreadyPaid && existingBill?.voucher_code) ? existingBill.voucher_code : appliedVoucher?.ma,
        discount_voucher: (wasAlreadyPaid && existingBill?.discount_voucher !== undefined) ? existingBill.discount_voucher : appliedVoucher?.gia_tri,
        payments,
        cash_amount: calculatedCash,
        transfer_amount: calculatedTransfer,
        images: cleanFinalImages,
        image_note: billImageNote || (existingBill?.image_note || ''),
        assigned_staff_ids: finalAssignedStaffIds,
      }

      let updatedBills = [...bills]
      if (editingBillId || bills.some(b => b.id === newId)) {
        updatedBills = bills.map((b) => (b.id === newId ? updatedBillObj : b))
      } else {
        updatedBills = [updatedBillObj, ...bills]
      }

      // Lưu bill trực tiếp vào SQLite server; nếu server từ chối thì báo lỗi và giữ nguyên form/modal
      const postRes = await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([updatedBillObj]),
      })
      if (!postRes.ok) {
        const errData = await postRes.json().catch(() => ({}))
        showToast(errData.error || 'Lưu hình thức thanh toán thất bại!', 'error')
        return
      }

      // Update Voucher status in DB via PATCH /api/vouchers/[ma]/use (nếu thanh toán lần đầu)
      if (appliedVoucher && !wasAlreadyPaid) {
        try {
          await fetch(`/api/vouchers/${appliedVoucher.ma}/use`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bill_id: newId }),
          })
        } catch (err) {
          console.error('Voucher use PATCH error:', err)
        }
      }

      // Thanh toán bằng số dư thẻ → trừ số dư thẻ của khách
      const truSoDuThe = payments.filter((p) => p.phuong_thuc === 'tru_so_du_the').reduce((s, p) => s + p.so_tien, 0)
      if (!wasAlreadyPaid) {
        // Chỉ tính tăng lượt ghé / chi tiêu khi thanh toán lần đầu
        await saveOrUpdateCustomer(custName, custPhone, finalBillTotal, truSoDuThe)
      } else if (truSoDuThe > 0) {
        // Đổi hình thức có dùng thẻ thì trừ số dư thẻ, không cộng thêm tổng chi tiêu
        await saveOrUpdateCustomer(custName, custPhone, 0, truSoDuThe)
      }

      setBills(updatedBills)
      setCachedBills(updatedBills)
      setBillStatus('da_thanh_toan')
      setBillSuccess(true)

      // Đồng bộ lập tức toàn bộ hệ thống: Quản lý Bill, Thu Chi (Ca làm việc, Sổ quỹ) và Doanh số
      queryClient.invalidateQueries({ queryKey: ['bills'] })
      queryClient.invalidateQueries({ queryKey: ['currentShift'] })
      queryClient.invalidateQueries({ queryKey: ['shiftHistory'] })
      queryClient.invalidateQueries({ queryKey: ['shift-cashbook'] })
      queryClient.invalidateQueries({ queryKey: ['doanh-so'] })

      // Đóng modal sau khi đã lưu thành công tuyệt đối
      setShowPaymentModal(false)

      if (wasAlreadyPaid) {
        showToast(`Đã lưu thay đổi hình thức thanh toán cho hóa đơn ${newId} thành công!`)
      } else {
        showToast(`Thanh toán hóa đơn ${newId} thành công!`)
        // Tự động mở và in phiếu hóa đơn khi thanh toán lần đầu
        setThermalPrintBill(updatedBillObj)
        setAutoPrintThermal(true)
        setIsThermalModalOpen(true)
      }
    } catch (err) {
      console.error('Lỗi lưu hóa đơn:', err)
      showToast(err instanceof Error ? err.message : 'Lưu hóa đơn thất bại', 'error')
    }
  }

  // HOÀN TIỀN (rule 10.2): server tạo bill điều chỉnh âm, bill gốc giữ nguyên
  const handleRefund = async () => {
    if (!editingBillId) return
    if (refundAmount <= 0 || refundReason.trim().length < 3) {
      showToast('Vui lòng nhập số tiền hoàn và lý do (tối thiểu 3 ký tự)!', 'error')
      return
    }
    if (!(await confirmDialog({ title: 'Hoàn tiền cho khách?', subject: `${refundAmount.toLocaleString('vi-VN')}đ — hóa đơn ${editingBillId}.`, description: 'Hệ thống tạo bill điều chỉnh, bill gốc giữ nguyên. Doanh số và hoa hồng KTV giảm theo tỷ lệ.', confirmLabel: 'Hoàn tiền' }))) return

    try {
      const res = await fetch(`/api/bills/${encodeURIComponent(editingBillId)}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ so_tien: refundAmount, ly_do: refundReason.trim(), phuong_thuc: refundMethod }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showToast(data.error || 'Hoàn tiền thất bại', 'error')
        return
      }
      showToast(`Đã hoàn ${refundAmount.toLocaleString('vi-VN')}đ — bill điều chỉnh ${data.bill_dieu_chinh_id}`)
      setRefundAmount(0)
      setRefundReason('')
      setBills(await loadBills())
    } catch {
      showToast('Mất kết nối máy chủ, chưa hoàn tiền!', 'error')
    }
  }

  const handleConfirmPaymentSuccess = () => {
    const payments: PaymentItem[] = []
    if (cashAmount > 0) payments.push({ phuong_thuc: 'tien_mat', so_tien: cashAmount })
    if (transferAmount > 0) payments.push({ phuong_thuc: 'chuyen_khoan', so_tien: transferAmount })
    if (payments.length === 0) payments.push({ phuong_thuc: 'tien_mat', so_tien: finalBillTotal })
    handleConfirmPaymentSuccessWithPayments(payments)
  }

  // Soft delete logic
  const handleOpenDeleteConfirm = (billId: string) => {
    setDeleteConfirmId(billId)
    setDeleteReasonInput('')
  }

  const handleConfirmDelete = () => {
    if (!deleteConfirmId) return
    const reason = deleteReasonInput.trim()
    if (!reason) {
      showToast('Vui lòng nhập lý do xóa hóa đơn!', 'error')
      return
    }

    const updatedBills = bills.map(b => {
      if (b.id === deleteConfirmId) {
        return {
          ...b,
          is_deleted: true,
          deleted_reason: reason,
          status: 'da_huy' as const,
        }
      }
      return b
    })

    saveBills(updatedBills)
    setBills(updatedBills)
    
    // Log to System Logs
    addSystemLog({
      action: 'XOA_BILL',
      mo_ta: `Xóa mềm hóa đơn ${deleteConfirmId} với lý do: ${reason}`,
      nguoi_thuc_hien: currentUser?.ho_ten || 'Lễ tân',
      vai_tro: activeRole,
      doi_tuong_id: deleteConfirmId
    })

    setDeleteConfirmId(null)
    setDeleteReasonInput('')
    showToast(`Đã xóa mềm hóa đơn ${deleteConfirmId} thành công!`)
  }

  const handleRestoreBill = (billId: string) => {
    const updatedBills = bills.map(b => {
      if (b.id === billId) {
        return {
          ...b,
          is_deleted: false,
          deleted_reason: undefined,
          status: 'da_thanh_toan' as const, // Mặc định chuyển về đã thanh toán khi khôi phục
        }
      }
      return b
    })
    saveBills(updatedBills)
    setBills(updatedBills)
    
    // Log to System Logs
    addSystemLog({
      action: 'KHOI_PHUC_BILL',
      mo_ta: `Khôi phục hóa đơn đã xóa ${billId}`,
      nguoi_thuc_hien: currentUser?.ho_ten || 'Lễ tân',
      vai_tro: activeRole,
      doi_tuong_id: billId
    })

    showToast(`Khôi phục hóa đơn ${billId} thành công!`)
  }

  const filteredBills = bills.filter((b) => {
    // Soft deleted filter
    if (filterTab === 'da_xoa') {
      return b.is_deleted === true
    }
    
    // Normal filter (skip soft deleted)
    // Yêu cầu 1: Nhân viên sẽ thấy toàn bộ bill trong danh sách (chỉ chặn chi tiết khi mở)
    const matchTab = filterTab === 'ALL' || b.status === filterTab
    const q = searchQuery.toLowerCase().trim()
    const matchSearch =
      !q ||
      b.id.toLowerCase().includes(q) ||
      b.customer_name.toLowerCase().includes(q) ||
      b.customer_phone.includes(q) ||
      (b.assigned_staff_ids || []).some((sid) => {
        const st = staffList.find((s) => s.id === sid)
        return st && st.ho_ten.toLowerCase().includes(q)
      }) ||
      (b.groups || []).some((g) => {
        const st = staffList.find((s) => s.id === g.nhan_vien_id)
        return st && st.ho_ten.toLowerCase().includes(q)
      })
    return matchTab && matchSearch
  })

  const activeServingCount = bills.filter((b) => b.status === 'dang_thuc_hien' && !b.is_deleted).length
  const totalPaidInModal = cashAmount + transferAmount
  const remainingToPay = Math.max(0, finalBillTotal - totalPaidInModal)

  // Helpers for Responsive Service Catalog Grid Tiles
  const categories = ['Tất cả', ...serviceGroups.map(g => g.ten_nhom)]
  const filteredServices = serviceCatalog.filter(service => {
    if (service.da_xoa) return false
    const matchesSearch = service.ten_dich_vu.toLowerCase().includes(catalogSearchQuery.toLowerCase())
    const serviceGroup = serviceGroups.find(g => g.id === service.nhom_dich_vu_id)
    const categoryName = serviceGroup ? serviceGroup.ten_nhom : 'Khác'
    const matchesCategory = catalogSelectedCategory === 'Tất cả' || categoryName === catalogSelectedCategory
    return matchesSearch && matchesCategory
  })
  const totalSelectedQty = Object.values(selectedCatalogItems).reduce((sum, q) => sum + q, 0)
  const totalSelectedAmount = Object.entries(selectedCatalogItems).reduce((sum, [id, qty]) => {
    const s = serviceCatalog.find(item => item.id === id)
    return sum + (s ? s.gia_niem_yet * qty : 0)
  }, 0)

  const targetGroup = groups.find(g => g.id === catalogTargetGroupId)
  const targetStaffObj = targetGroup 
    ? staffList.find(st => st.id === targetGroup.nhan_vien_id)
    : staffList.find(st => st.id === selectedStaffIdForNewItem)
  const targetStaffName = targetStaffObj?.ho_ten || ''
  const displayStaffName = targetStaffObj ? getStaffDisplayName(targetStaffObj) : (targetStaffName ? getStaffDisplayName(targetStaffName) : '')

  if (!isMounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-slate-500 font-medium">
          <LoadingSpinner size="md" />
          <span>Đang tải dữ liệu hóa đơn...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* HEADER BAR - ẨN KHI Ở FORM ĐỂ TIẾT KIỆM KHÔNG GIAN THEO YÊU CẦU CỦA SẾP */}
      {subView === 'LIST' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div>
            <div className="flex items-center space-x-2 text-rose-600 mb-1">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">QUẢN LÝ HÓA ĐƠN POS</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Quản Lý Hóa Đơn & POS
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Quản lý danh sách hóa đơn, tính toán doanh thu, hoa hồng thợ và xử lý thanh toán trực tiếp
            </p>
          </div>

          {currentPerms.tao_su_bill && (
            <button
              onClick={handleOpenCreateForm}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ Tạo Hóa Đơn Mới</span>
            </button>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 1: MAIN BILL LIST TABLE */}
      {/* ========================================================================= */}
      {subView === 'LIST' && (
        <div className="space-y-4">
          {/* Tab Selector & Search */}
          <div className="ts-card flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              <button
                onClick={() => setFilterTab('dang_thuc_hien')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  filterTab === 'dang_thuc_hien'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Đang Thực Hiện ({activeServingCount})</span>
              </button>

              <button
                onClick={() => setFilterTab('da_thanh_toan')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  filterTab === 'da_thanh_toan'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã Thanh Toán</span>
              </button>

              <button
                onClick={() => setFilterTab('ALL')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  filterTab === 'ALL'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Tất Cả
              </button>

              {(activeRole === 'chu_tiem' || activeRole === 'le_tan') && (
                <button
                  onClick={() => setFilterTab('da_xoa')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    filterTab === 'da_xoa'
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Thùng Rác ({bills.filter(b => b.is_deleted).length})</span>
                </button>
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted" />
              <input
                type="text"
                placeholder="Tìm mã bill, tên khách, SĐT..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface border border-line rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder-zinc-400 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Table */}
          <div className="ts-table-card">
            <div className="overflow-x-auto">
              <table className="ts-table">
                <thead>
                  <tr>
                    <th className="px-2 py-3 sm:p-3.5">Mã<span className="hidden sm:inline"> Đơn Bill</span></th>
                    <th className="px-2 py-3 sm:p-3.5">Khách Hàng</th>
                    <th className="px-2 py-3 sm:p-3.5">Thợ<span className="hidden sm:inline"> Phục Vụ</span></th>
                    <th className="px-2 py-3 sm:p-3.5"><span className="hidden sm:inline">Lần </span>Cập Nhật</th>
                    <th className="px-2 py-3 sm:p-3.5 text-right">Tổng<span className="hidden sm:inline"> Tiền (VND)</span></th>
                    <th className="px-2 py-3 sm:p-3.5">Trạng Thái</th>
                    <th className="px-2 py-3 sm:p-3.5 text-center hidden sm:table-cell">Thao Tác</th>
                  </tr>
                </thead>
                <tbody>
                  {isBillsLoading && bills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8">
                        <LoadingSpinner label="Đang tải danh sách hóa đơn..." minHeight="min-h-[220px]" />
                      </td>
                    </tr>
                  ) : filteredBills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-muted">
                        Không có hóa đơn nào khớp với bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredBills.map((b) => {
                      const totalBillAmt = (b.groups || []).reduce(
                        (sum, g) => sum + (g?.items || []).reduce((iSum, i) => iSum + (i.so_luong || 0) * (i.gia_thuc_thu || 0), 0),
                        0
                      ) - (b.discount_amount || 0) - (b.discount_voucher || 0)
                      
                      // Lấy danh sách thợ tham gia thực tế hoặc được phân công vào hóa đơn
                      let displayStaffIds: string[] = []

                      if (b.status === 'da_thanh_toan') {
                        // Khi đã hoàn thành: Bill tổng chỉ cập nhật theo danh sách trong Bảng dịch vụ (Nhân viên tham gia thực tế)
                        const activeGroups = (b.groups || []).filter((g) => g.items && g.items.length > 0)
                        const staffInItems = activeGroups.flatMap((g) => (g.items || []).map((i) => i.nv_ghi_de_id || g.nhan_vien_id)).filter(Boolean)
                        const actualStaff = Array.from(new Set([...activeGroups.map((g) => g.nhan_vien_id), ...staffInItems])).filter(Boolean)

                        if (actualStaff.length > 0) {
                          displayStaffIds = actualStaff
                        } else {
                          displayStaffIds = b.assigned_staff_ids && b.assigned_staff_ids.length > 0
                            ? b.assigned_staff_ids
                            : (b.groups || []).map((g) => g.nhan_vien_id).filter(Boolean)
                        }
                      } else {
                        // Khi đang thực hiện: Trong Bill có bao nhiêu nhân viên (ô Nhân viên + bảng Dịch vụ) thì Bill tổng có bấy nhiêu nhân viên
                        const staffInItems = (b.groups || []).flatMap((g) => (g.items || []).map((i) => i.nv_ghi_de_id || g.nhan_vien_id)).filter(Boolean)
                        const staffFromGroups = (b.groups || []).map((g) => g.nhan_vien_id).filter(Boolean)
                        const staffFromAssigned = b.assigned_staff_ids || []

                        displayStaffIds = Array.from(new Set([...staffFromAssigned, ...staffFromGroups, ...staffInItems])).filter(Boolean)
                      }

                      // Lọc bỏ mã nv-1 hoặc mã không tồn tại trong danh sách nhân viên của tiệm
                      const validStaffIds = new Set(staffList.map((s) => s.id))
                      const cleanDisplayStaffIds = displayStaffIds.filter((sid) => sid !== 'nv-1' || validStaffIds.has('nv-1'))

                      const staffNames = Array.from(new Set(cleanDisplayStaffIds.map((sid) => {
                        const st = staffList.find((s) => s.id === sid || s.ho_ten === sid)
                        if (st) {
                          return getStaffDisplayName(st)
                        }
                        if (sid) {
                          const match = staffList.find((s) => s.id.toLowerCase() === sid.toLowerCase())
                          if (match) {
                            return getStaffDisplayName(match)
                          }
                        }
                        // Nếu sid là mã ID dạng nv- hoặc grp- mà không có trong staffList thì bỏ qua
                        if (sid.startsWith('nv-') || sid.startsWith('grp-')) {
                          return null
                        }
                        return getStaffDisplayName(sid) || null
                      }))).filter(Boolean).join(', ') || '—'

                      return (
                        <tr key={b.id} className="hover:bg-rose-50/40 transition-colors">
                          <td 
                            onClick={() => {
                              if (!b.is_deleted) {
                                handleOpenEditForm(b.id)
                              }
                            }}
                            className="px-2 py-3 sm:p-3.5 font-mono font-bold text-brand-gold-hover hover:text-brand-gold cursor-pointer hover:underline text-xs whitespace-nowrap"
                          >
                            <span>{b.id}</span>
                            {b.status === 'da_thanh_toan' && (!b.images || b.images.length === 0) && !b.image_note && (
                              <span title="Bill chưa đính kèm ảnh sản phẩm" className="ml-1 text-amber-500 text-[10px]">📷⚠️</span>
                            )}
                          </td>
                          <td className="px-2 py-3 sm:p-3.5">
                            <div className="font-bold text-foreground text-[11px] sm:text-xs whitespace-nowrap overflow-hidden max-w-[80px] sm:max-w-none text-ellipsis" title={b.customer_name}>{b.customer_name}</div>
                            <div className="text-[9px] sm:text-[10px] text-muted font-mono">{b.customer_phone}</div>
                          </td>
                          <td className="px-2 py-3 sm:p-3.5 text-foreground/80 font-medium text-[11px] sm:text-xs" title={staffNames}>{staffNames}</td>
                          <td className="px-2 py-3 sm:p-3.5 text-muted text-[10px] sm:text-[11px] font-mono">
                            <span suppressHydrationWarning>{formatBillTime(b.updated_at || b.created_at)}</span>
                          </td>
                          <td className="px-2 py-3 sm:p-3.5 text-right font-mono font-extrabold text-rose-600 text-xs sm:text-sm whitespace-nowrap">
                            <span suppressHydrationWarning>{Math.max(0, totalBillAmt).toLocaleString()} đ</span>
                          </td>
                          <td className="px-2 py-3 sm:p-3.5">
                            {b.is_deleted ? (
                              <span className="inline-flex flex-col text-left">
                                <span className="inline-flex items-center space-x-1 bg-page text-foreground/80 px-1.5 py-0.5 rounded border border-line-strong font-bold text-[9px] sm:text-[11px] whitespace-nowrap">
                                  <XCircleIcon className="w-2.5 h-2.5 text-muted" />
                                  <span>Đã Hủy</span>
                                </span>
                              </span>
                            ) : (
                              <>
                                {b.status === 'dang_thuc_hien' && (
                                  <span className="inline-flex items-center space-x-1 bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded border border-amber-200 font-bold text-[9px] sm:text-[11px] whitespace-nowrap">
                                    <Clock className="w-2.5 h-2.5" />
                                    <span>Đang Làm</span>
                                  </span>
                                )}
                                {b.status === 'da_thanh_toan' && (
                                  <span className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200 font-bold text-[9px] sm:text-[11px] whitespace-nowrap">
                                    <CheckCircle2 className="w-2.5 h-2.5" />
                                    <span>Đã Bán</span>
                                  </span>
                                )}
                                {b.status === 'da_hoan_tien' && (
                                  <div className="flex flex-col items-start space-y-0.5">
                                    <span className="inline-flex items-center space-x-1 bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded border border-rose-200 font-bold text-[9px] sm:text-[11px] whitespace-nowrap">
                                      <RotateCcw className="w-2.5 h-2.5" />
                                      <span>Hoàn</span>
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-2 py-3 sm:p-3.5 text-center hidden sm:table-cell">
                            <div className="flex items-center justify-center space-x-1.5">
                              {!b.is_deleted ? (
                                <>
                                  {b.status === 'dang_thuc_hien' && (
                                    <>
                                      <button
                                        onClick={() => handleOpenEditForm(b.id)}
                                        className="inline-flex items-center space-x-1 bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 px-2 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                                        title="Sửa chi tiết hóa đơn"
                                      >
                                        <Edit3 className="w-2.5 h-2.5" />
                                        <span>Sửa đơn</span>
                                      </button>

                                      {currentPerms.tao_su_bill && (
                                        <button
                                          onClick={() => handleOpenEditForm(b.id)}
                                          className="btn-primary inline-flex items-center space-x-1 px-1.5 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                                        >
                                          <CreditCard className="w-2.5 h-2.5" />
                                          <span className="hidden sm:inline">POS / Thu Tiền</span>
                                          <span className="sm:hidden">Thu</span>
                                        </button>
                                      )}

                                      <button
                                        onClick={() => {
                                          setThermalPrintBill(b)
                                          setIsThermalModalOpen(true)
                                        }}
                                        className="btn-outline inline-flex items-center space-x-1 px-1.5 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                                        title="In hóa đơn tạm tính"
                                      >
                                        <Printer className="w-2.5 h-2.5" />
                                        <span>In tạm tính</span>
                                      </button>
                                    </>
                                  )}

                                  {b.status === 'da_thanh_toan' && (
                                    <>
                                      {activeRole === 'chu_tiem' ? (
                                        <button
                                          onClick={() => handleOpenEditForm(b.id, 'chu_tiem')}
                                          className="inline-flex items-center space-x-1 bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 px-2 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap mr-1.5"
                                          title="Chủ tiệm / Admin chỉnh sửa hóa đơn đã thanh toán"
                                        >
                                          <Edit3 className="w-2.5 h-2.5" />
                                          <span>Sửa Bill</span>
                                        </button>
                                      ) : (
                                        <button
                                          onClick={() => handleOpenEditForm(b.id, activeRole)}
                                          className="text-[9px] sm:text-xs text-brand-gold hover:underline font-bold cursor-pointer mr-1.5 whitespace-nowrap"
                                        >
                                          Xem
                                        </button>
                                      )}
                                      <button
                                        onClick={() => {
                                          setThermalPrintBill(b)
                                          setAutoPrintThermal(true)
                                          setIsThermalModalOpen(true)
                                        }}
                                        className="inline-flex items-center space-x-1 bg-page text-foreground border border-line-strong hover:bg-zinc-200 px-1.5 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap mr-1.5"
                                        title="In lại phiếu hóa đơn"
                                      >
                                        <Printer className="w-2.5 h-2.5" />
                                        <span>In bill</span>
                                      </button>
                                      {currentPerms.dien_thong_tin_hoan_tien && (
                                        <button
                                          onClick={() => handleOpenEditForm(b.id, 'chu_tiem')}
                                          className="text-[9px] sm:text-xs text-rose-600 hover:underline font-bold cursor-pointer whitespace-nowrap"
                                        >
                                          Hoàn
                                        </button>
                                      )}
                                    </>
                                  )}
                                  
                                  {/* Soft delete action */}
                                  {currentPerms.xoa_bill && (
                                    <button
                                      onClick={() => handleOpenDeleteConfirm(b.id)}
                                      className="text-muted hover:text-rose-600 hover:bg-rose-50 p-1 rounded transition-colors"
                                      title="Xóa mềm bill"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </>
                              ) : (
                                // For soft-deleted bills (Trash Bin)
                                <>
                                  <button
                                    onClick={() => handleRestoreBill(b.id)}
                                    className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 px-2 py-0.5 rounded font-bold text-[9px] sm:text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <Undo className="w-2.5 h-2.5" />
                                    <span>Khôi phục</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal with Reason */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface max-w-md w-full p-6 rounded-xl border border-line space-y-4">
            <h4 className="text-sm font-bold text-foreground flex items-center space-x-2">
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>Xác Nhận Xóa Mềm Hóa Đơn {deleteConfirmId}</span>
            </h4>
            <p className="text-xs text-muted">
              Hóa đơn sẽ được chuyển vào mục lưu trữ (thùng rác), ghi giảm trừ doanh thu và doanh số Nhân viên tương ứng.
            </p>
            <div className="space-y-1">
              <label htmlFor="del_reason" className="text-xs font-bold text-muted block">Lý do xóa hóa đơn</label>
              <input
                id="del_reason"
                type="text"
                placeholder="Nhập lý do xóa (ví dụ: Khách đổi lịch, nhầm bàn...)"
                value={deleteReasonInput}
                onChange={(e) => setDeleteReasonInput(e.target.value)}
                className="w-full bg-page border border-line rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-rose-500 text-foreground font-medium"
              />
            </div>
            <div className="flex items-center justify-end space-x-2 pt-2 text-xs">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="bg-page hover:bg-slate-200 text-foreground/80 px-4 py-2 rounded-xl font-bold"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmDelete}
                className="btn-danger px-4 py-2 rounded-xl font-bold"
              >
                Đồng Ý Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: OPTIMIZED 2-COLUMN POS LAYOUT FORM */}
      {/* ========================================================================= */}
      {subView === 'FORM' && (
        <WebBillForm
          editingBillId={editingBillId}
          billStatus={billStatus}
          activeRole={activeRole}
          isOwnerOrAdmin={isOwnerOrAdmin}
          currentUser={currentUser}
          currentPerms={currentPerms}

          custName={custName}
          setCustName={setCustName}
          custPhone={custPhone}
          setCustPhone={setCustPhone}
          custDeposit={custDeposit}
          custVipBalance={custVipBalance}
          note={note}
          setNote={setNote}
          matchedCustomers={matchedCustomers}
          activeCustFieldFocus={activeCustFieldFocus}
          setActiveCustFieldFocus={setActiveCustFieldFocus}
          onSelectCustomer={(c) => {
            setCustName(c.ho_ten)
            setCustPhone(c.sdt)
            setCustDeposit(c.so_du_the || 0)
            setCustVipBalance(c.tong_chi_tieu || 0)
            setActiveCustFieldFocus(null)
          }}

          flatServices={flatServices}
          totalServicesCount={totalServicesCount}
          uniqueStaffCount={uniqueStaffCount}
          staffBreakdown={staffBreakdown}

          onChangeItemStaff={handleChangeItemStaff}
          onUpdateItemPrice={handleUpdateItemPrice}
          onUpdateItemQty={handleUpdateItemQty}
          onUpdateItemDiscountPercent={handleUpdateItemDiscountPercent}
          onRemoveFlatItem={handleRemoveFlatItem}

          staffList={staffList}
          serviceGroups={serviceGroups}
          serviceCatalog={serviceCatalog}
          selectedStaffIdForNewItem={selectedStaffIdForNewItem}
          setSelectedStaffIdForNewItem={setSelectedStaffIdForNewItem}
          onAssignStaffToBill={handleAssignStaffToBill}
          assignedStaffIds={assignedStaffIds}
          onUpdateAssignedStaffIds={handleUpdateAssignedStaff}

          webSearchQuery={webSearchQuery}
          setWebSearchQuery={setWebSearchQuery}
          webSelectedCategory={webSelectedCategory}
          setWebSelectedCategory={setWebSelectedCategory}
          customServiceParsed={customServiceParsed}
          popularServices={popularServices}
          webCategories={webCategories}
          filteredWebServices={filteredWebServices}
          onAddService={handleAddServiceToBill}
          onOpenCatalogModal={() => {
            const ktvStaff = staffList.find(s => 
              (currentUser?.nhan_vien_id && s.id === currentUser.nhan_vien_id) ||
              (currentUser?.ho_ten && s.ho_ten.toLowerCase().includes(currentUser.ho_ten.toLowerCase()))
            )
            const activeStaff = staffList.filter(s => s.dang_lam_viec !== false)
            const targetStaffId = (!isOwnerOrAdmin && ktvStaff)
              ? ktvStaff.id
              : (selectedStaffIdForNewItem || activeStaff[0]?.id || staffList[0]?.id || '')
            const staffObj = staffList.find(s => s.id === targetStaffId) || activeStaff[0] || staffList[0]
            const staffShortName = staffObj ? getStaffDisplayName(staffObj) : 'Thợ'

            // Kiểm tra xem đã có nhóm nào của thợ này chưa
            const existingGroup = groups.find(g => g.nhan_vien_id === targetStaffId)
            if (existingGroup) {
              handleOpenCatalogModal(existingGroup.id)
            } else if (groups.length === 1 && groups[0].items.length === 0) {
              // Nhóm duy nhất đang rỗng -> Cập nhật sang thợ được chọn
              const updatedGroup = {
                ...groups[0],
                nhan_vien_id: targetStaffId,
                ten_nhom: `KTV: ${staffShortName}`
              }
              setGroups([updatedGroup])
              handleOpenCatalogModal(updatedGroup.id)
            } else {
              // Tạo nhóm mới cho thợ được chọn
              const newGroupId = `grp-${Date.now()}`
              const newGroup: ServiceGroup = {
                id: newGroupId,
                nhan_vien_id: targetStaffId,
                nhom_dich_vu_id: 'nhom-nail',
                ten_nhom: `KTV: ${staffShortName}`,
                isExpanded: true,
                items: []
              }
              setGroups(prev => [...prev, newGroup])
              handleOpenCatalogModal(newGroupId)
            }
          }}

          billImages={billImages}
          billImageNote={billImageNote}
          setBillImageNote={setBillImageNote}
          onAddBillImages={handleAddBillImages}
          onRemoveBillImage={handleRemoveBillImage}
          onLightboxImage={setLightboxImage}

          appliedVoucher={appliedVoucher}
          voucherCodeInput={voucherCodeInput}
          setVoucherCodeInput={setVoucherCodeInput}
          onApplyVoucher={handleApplyVoucher}
          onRemoveVoucher={handleRemoveVoucher}
          discountType={discountType}
          setDiscountType={setDiscountType}
          billDiscountInput={billDiscountInput}
          setBillDiscountInput={setBillDiscountInput}

          refundAmount={refundAmount}
          setRefundAmount={setRefundAmount}
          refundReason={refundReason}
          setRefundReason={setRefundReason}
          refundMethod={refundMethod}
          setRefundMethod={setRefundMethod}
          onRefund={handleRefund}

          grandSubtotal={grandSubtotal}
          calculatedDiscount={calculatedDiscount}
          voucherDiscount={voucherDiscount}
          finalBillTotal={finalBillTotal}
          currentPaidAmount={currentPaidAmount}
          remainingBalance={remainingBalance}
          currentPayments={billPayments}

          onClose={() => {
            setSubView('LIST')
            if (typeof window !== 'undefined' && window.location.search) {
              router.replace('/bill')
            }
          }}
          onSaveDraft={handleSaveDraft}
          onOpenPayment={() => setShowPaymentModal(true)}
          onPrintPreReceipt={() => {
            const currentBillData: BillData = {
              id: editingBillId || `HD${Date.now().toString().slice(-6)}`,
              customer_name: custName || 'Khách vãng lai',
              customer_phone: custPhone || '',
              customer_deposit: custDeposit,
              customer_vip_balance: custVipBalance,
              groups: groups,
              discount_amount: calculatedDiscount,
              discount_type: discountType,
              use_deposit: useDeposit,
              status: billStatus,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              created_by: currentUser?.ho_ten || 'Lễ tân',
            }
            setThermalPrintBill(currentBillData)
            setIsThermalModalOpen(true)
          }}
          onOpenDeleteConfirm={() => editingBillId && handleOpenDeleteConfirm(editingBillId)}
          onShowAuditLog={() => editingBillId && handleShowAuditLog(editingBillId)}
          deletedItemBackup={deletedItemBackup}
          onUndoDelete={handleUndoDelete}
        />
      )}



      {/* Reusable Service Catalog Modal Component */}
      <ServiceCatalogModal
        isOpen={isMobileCatalogOpen && Boolean(catalogTargetGroupId)}
        onClose={() => {
          setIsMobileCatalogOpen(false)
          setCatalogTargetGroupId(null)
        }}
        targetStaffName={displayStaffName || 'Thợ'}
        serviceCatalog={serviceCatalog}
        serviceGroups={serviceGroups}
        onConfirm={(selectedList) => {
          if (!catalogTargetGroupId || selectedList.length === 0) return
          const nowTimeStr = new Date().toISOString()
          const newItems: LineItem[] = selectedList.map(({ service, quantity }) => ({
            id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            dich_vu_id: service.id,
            ten_dich_vu: service.ten_dich_vu,
            gia_niem_yet: service.gia_niem_yet,
            gia_thuc_thu: service.gia_niem_yet,
            so_luong: quantity,
            added_at: nowTimeStr,
            is_done: false,
            duration_minutes: service.thoi_luong_phut,
          }))

          setGroups((prevGroups) =>
            prevGroups.map((g) => {
              if (g.id === catalogTargetGroupId) {
                return {
                  ...g,
                  items: [...g.items, ...newItems],
                }
              }
              return g
            })
          )
          showToast(`Đã thêm ${newItems.length} dịch vụ vào nhóm!`, 'success')
        }}
      />

      {/* THS-004 Audit History Drawer Modal */}
      {showAuditModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-surface rounded-2xl p-6 max-w-lg w-full border border-line space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-base font-extrabold text-foreground flex items-center space-x-2 font-beauty">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Lịch Sử Thay Đổi — Bill #{auditBillId}</span>
                </h3>
                <p className="text-[11px] text-muted">Nhật ký thay đổi bất biến (Audit Trail)</p>
              </div>

              <button
                onClick={() => setShowAuditModal(false)}
                className="p-1 text-muted hover:text-foreground/80 rounded-lg cursor-pointer"
              >
                <XCircleIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {auditLoading ? (
                <div className="text-center py-8 text-xs text-muted font-mono">Đang tải nhật ký...</div>
              ) : auditEntries.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted italic">Chưa ghi nhận lịch sử thay đổi nào cho bill này.</div>
              ) : (
                auditEntries.map((entry, idx) => (
                  <div key={entry.id || idx} className="p-3.5 bg-page border border-line rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-muted">
                      <span className="font-extrabold text-foreground">
                        {cleanStaffName(entry.nhan_vien?.ho_ten || entry.nguoi_thuc_hien || 'Nhân viên')}
                      </span>
                      <span className="font-mono text-[10px] text-muted">
                        {new Date(entry.thoi_gian || entry.created_at || Date.now()).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        entry.hanh_dong === 'INSERT'
                          ? 'bg-emerald-100 text-emerald-800'
                          : entry.hanh_dong === 'DELETE'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {entry.hanh_dong === 'INSERT' ? 'TẠO MỚI' : entry.hanh_dong === 'DELETE' ? 'XÓA' : 'CẬP NHẬT'}
                      </span>
                      <span className="text-[11px] text-muted font-mono">Bảng: {entry.bang || 'bill'}</span>
                    </div>

                    <div className="bg-surface p-2.5 rounded-lg border border-line space-y-1 font-mono text-[11px] text-foreground/80">
                      {formatAuditDiff(entry.du_lieu_cu, entry.du_lieu_moi).map((diffLine, dIdx) => (
                        <div key={dIdx} className="flex items-start space-x-1.5">
                          <span className="text-amber-500 font-bold">•</span>
                          <span>{diffLine}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-line text-right">
              <button
                onClick={() => setShowAuditModal(false)}
                className="btn-outline px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative max-w-2xl w-full">
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute -top-10 right-0 text-white font-bold text-xs bg-zinc-800/80 px-3 py-1 rounded-full cursor-pointer hover:bg-zinc-700"
            >
              Đóng (ESC)
            </button>
            <img src={lightboxImage} alt="Ảnh sản phẩm full" className="w-full max-h-[80vh] object-contain rounded-2xl border border-white/20" />
          </div>
        </div>
      )}

      {/* Multi-method Payment Modal (F-02 Spec) */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        totalAmount={finalBillTotal}
        customerName={custName}
        customerDepositBalance={custDeposit}
        initialPayments={billPayments}
        isPaidBill={billStatus === 'da_thanh_toan'}
        onConfirm={handleConfirmPaymentSuccessWithPayments}
      />

      {/* Thermal Receipt Print Modal */}
      <ThermalReceiptModal
        isOpen={isThermalModalOpen}
        onClose={() => {
          setIsThermalModalOpen(false)
          setAutoPrintThermal(false)
        }}
        bill={thermalPrintBill}
        staffName={cleanStaffName(currentUser?.ho_ten || 'Lễ tân')}
        staffList={staffList}
        serviceGroups={serviceGroups}
        autoPrint={autoPrintThermal}
      />
    </div>
  )
}

function XCircleIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function formatAuditDiff(oldObj: Record<string, any> | null, newObj: Record<string, any> | null): string[] {
  if (!oldObj && newObj) return ['Khởi tạo bản ghi mới']
  if (oldObj && !newObj) return ['Hủy / Xóa bản ghi']
  if (!oldObj || !newObj) return ['Thay đổi thông tin']

  const changes: string[] = []
  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)])

  for (const k of keys) {
    if (k === 'updated_at' || k === 'created_at' || k === 'id') continue
    const val1 = oldObj[k]
    const val2 = newObj[k]

    if (JSON.stringify(val1) !== JSON.stringify(val2)) {
      if (k.includes('tien') || k.includes('tong') || k.includes('gia') || k.includes('amount') || k.includes('so_tien')) {
        changes.push(`${k}: ${typeof val1 === 'number' ? val1.toLocaleString('vi-VN') + ' đ' : val1 || 0} → ${typeof val2 === 'number' ? val2.toLocaleString('vi-VN') + ' đ' : val2 || 0}`)
      } else {
        changes.push(`${k}: ${val1 !== undefined && val1 !== null ? val1 : 'null'} → ${val2 !== undefined && val2 !== null ? val2 : 'null'}`)
      }
    }
  }

  return changes.length > 0 ? changes : ['Cập nhật trạng thái bản ghi']
}

export default UnifiedBillPageContentInner


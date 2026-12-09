'use client'

import { useState } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import * as XLSX from 'xlsx'
import Link from 'next/link'
import {
  Plus,
  FileSpreadsheet,
  Trash2,
  Edit3,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  Boxes,
  Tag,
  X,
  Settings2,
  Check,
} from 'lucide-react'
import { formatVND, parseVND } from '@/lib/format-utils'
import { DichVu, NhomDichVu, getCurrentUser, getStoredPermissions, defaultPermissions } from '@/lib/bill-store'
import {
  useServicesQuery,
  useSaveServicesMutation,
  usePermissionsQuery,
  useServiceTagsQuery,
  useCreateServiceTagMutation,
  useUpdateServiceTagMutation,
  useDeleteServiceTagMutation,
} from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'

export default function ServicesPage() {
  const { data, isLoading } = useServicesQuery()
  const saveServicesMutation = useSaveServicesMutation()
  const { data: serverPermissions } = usePermissionsQuery()

  const currentUser = getCurrentUser()
  const currentRole = currentUser?.vai_tro || 'ky_thuat_vien'
  const activePermsMap = serverPermissions || getStoredPermissions()
  const rawPerms = activePermsMap?.[currentRole]
  const p = rawPerms?.permissions || rawPerms || defaultPermissions[currentRole] || {}

  const canAccess = currentRole === 'chu_tiem' || Boolean(p.quan_ly_dich_vu)

  const groups = data?.groups || []
  const services = data?.services || []

  const [serviceSearchTerm, setServiceSearchTerm] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL')
  const [importReport, setImportReport] = useState<string | null>(null)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  const { data: serverTags = [] } = useServiceTagsQuery()
  const createTagMutation = useCreateServiceTagMutation()
  const updateTagMutation = useUpdateServiceTagMutation()
  const deleteTagMutation = useDeleteServiceTagMutation()

  const [selectedTag, setSelectedTag] = useState<string>('ALL')

  // Manage Tags Modal State
  const [showManageTagsModal, setShowManageTagsModal] = useState(false)
  const [newTagNameInput, setNewTagNameInput] = useState('')
  const [editingTagId, setEditingTagId] = useState<string | null>(null)
  const [editingTagNameInput, setEditingTagNameInput] = useState('')

  // Add Modals
  const [showAddGroup, setShowAddGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')

  const [showAddService, setShowAddService] = useState(false)
  const [newServiceName, setNewServiceName] = useState('')
  const [newServiceGroupId, setNewServiceGroupId] = useState<string>('')
  const [newServicePrice, setNewServicePrice] = useState<number>(200000)
  const [newServiceCommission, setNewServiceCommission] = useState<number>(0.10)
  const [newServiceTags, setNewServiceTags] = useState<string[]>([])
  const [newTagInput, setNewTagInput] = useState('')

  // Edit Service State (UPDATE)
  const [editingService, setEditingService] = useState<DichVu | null>(null)
  const [editTagInput, setEditTagInput] = useState('')
  // Edit Group State (UPDATE)
  const [editingGroup, setEditingGroup] = useState<NhomDichVu | null>(null)

  if (!canAccess) {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-surface rounded-2xl border border-line space-y-3">
        <h2 className="text-base font-extrabold text-rose-600 font-beauty">Không Có Quyền Truy Cập</h2>
        <p className="text-xs text-muted">Chức năng Quản lý Bảng giá & Dịch vụ chỉ dành cho Chủ tiệm và Lễ tân/Thu ngân được cấp quyền.</p>
        <Link href="/" className="ts-btn ts-btn--primary ts-btn--sm mt-2">
          Quay lại Trang Chủ
        </Link>
      </div>
    )
  }

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục dịch vụ..." minHeight="min-h-[400px]" />
  }

  // CREATE Group
  const handleAddGroup = async () => {
    if (!newGroupName.trim()) {
      showToast('Sếp vui lòng nhập tên nhóm dịch vụ!', 'error')
      return
    }
    const newG: NhomDichVu = {
      id: `nhom-${Date.now()}`,
      ten_nhom: newGroupName.trim(),
      thu_tu: groups.length + 1,
      da_xoa: false,
    }
    const updated = [...groups, newG]
    try {
      await saveServicesMutation.mutateAsync({ groups: updated, services })
      showToast(`Đã thêm nhóm dịch vụ "${newGroupName.trim()}"!`)
      setNewGroupName('')
      setShowAddGroup(false)
    } catch (err: any) {
      showToast(err.message || 'Không thể lưu nhóm dịch vụ', 'error')
    }
  }

  // UPDATE Group
  const handleUpdateGroup = async () => {
    if (!editingGroup || !editingGroup.ten_nhom.trim()) {
      showToast('Sếp vui lòng nhập tên nhóm dịch vụ!', 'error')
      return
    }
    const updated = groups.map((g) => (g.id === editingGroup.id ? editingGroup : g))
    try {
      await saveServicesMutation.mutateAsync({ groups: updated, services })
      showToast(`Đã cập nhật nhóm dịch vụ "${editingGroup.ten_nhom.trim()}"!`)
      setEditingGroup(null)
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật nhóm dịch vụ', 'error')
    }
  }

  // CREATE Service
  const handleAddService = async () => {
    if (!newServiceName.trim()) {
      showToast('Sếp vui lòng nhập tên dịch vụ / sản phẩm!', 'error')
      return
    }
    const defaultGid = newServiceGroupId || groups.find(g => !g.da_xoa)?.id || 'nhom-nail'
    const newS: DichVu = {
      id: `dv-${Date.now()}`,
      nhom_dich_vu_id: defaultGid,
      ten_dich_vu: newServiceName.trim(),
      gia_niem_yet: Math.round(Number(newServicePrice || 0)),
      ty_le_hh: Number(newServiceCommission ?? 0.1),
      thoi_luong_phut: 45,
      da_xoa: false,
      tags: newServiceTags,
    }
    const updated = [...services, newS]
    try {
      await saveServicesMutation.mutateAsync({ services: updated, groups })
      showToast(`Đã thêm thành công "${newServiceName.trim()}"!`)
      setNewServiceName('')
      setNewServiceTags([])
      setNewTagInput('')
      setShowAddService(false)
    } catch (err: any) {
      showToast(err.message || 'Không thể lưu dịch vụ lên Server', 'error')
    }
  }

  // UPDATE Service
  const handleUpdateService = async () => {
    if (!editingService || !editingService.ten_dich_vu.trim()) {
      showToast('Sếp vui lòng nhập tên dịch vụ / sản phẩm!', 'error')
      return
    }
    const updated = services.map((s) => (s.id === editingService.id ? editingService : s))
    try {
      await saveServicesMutation.mutateAsync({ services: updated, groups })
      showToast(`Đã cập nhật "${editingService.ten_dich_vu.trim()}"!`)
      setEditingService(null)
      setEditTagInput('')
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật dịch vụ', 'error')
    }
  }

  // SOFT DELETE Service
  const handleSoftDeleteService = async (id: string) => {
    const target = services.find((s) => s.id === id)
    if (!target) return
    if (
      await confirmDialog({
        title: 'Xóa dịch vụ?',
        subject: target.ten_dich_vu,
        description: 'sẽ ẩn khỏi danh mục menu. Các bill cũ vẫn giữ đúng tên và giá niêm yết.',
        confirmLabel: 'Xóa dịch vụ',
      })
    ) {
      const updated = services.map((s) => (s.id === id ? { ...s, da_xoa: true } : s))
      try {
        await saveServicesMutation.mutateAsync({ services: updated, groups })
        showToast(`Đã xóa dịch vụ "${target.ten_dich_vu}"!`)
      } catch (err: any) {
        showToast(err.message || 'Không thể xóa dịch vụ', 'error')
      }
    }
  }

  // CREATE Tag
  const handleCreateTag = async () => {
    const raw = newTagNameInput.trim().replace(/^#/, '')
    if (!raw) {
      showToast('Sếp vui lòng nhập tên tag!', 'error')
      return
    }
    try {
      await createTagMutation.mutateAsync({ name: raw })
      showToast(`Đã thêm tag #${raw} thành công!`)
      setNewTagNameInput('')
    } catch (err: any) {
      showToast(err.message || 'Không thể tạo tag', 'error')
    }
  }

  // START EDIT Tag
  const handleStartEditTag = (id: string, name: string) => {
    setEditingTagId(id)
    setEditingTagNameInput(name)
  }

  // SAVE EDIT Tag
  const handleSaveEditTag = async (id: string) => {
    const raw = editingTagNameInput.trim().replace(/^#/, '')
    if (!raw) {
      showToast('Sếp vui lòng nhập tên tag!', 'error')
      return
    }
    try {
      await updateTagMutation.mutateAsync({ id, name: raw })
      showToast(`Đã cập nhật tag #${raw}!`)
      setEditingTagId(null)
      setEditingTagNameInput('')
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật tag', 'error')
    }
  }

  // DELETE Tag
  const handleDeleteTag = async (tagId: string, tagName: string) => {
    const usageCount = activeServices.filter((s) => (s.tags || []).includes(tagName)).length
    const confirmed = await confirmDialog({
      title: `Xóa tag #${tagName}?`,
      subject: `#${tagName}`,
      description:
        usageCount > 0
          ? `Tag này đang được gắn cho ${usageCount} dịch vụ. Nếu xóa, hệ thống sẽ tự động gỡ tag #${tagName} khỏi tất cả các dịch vụ này.`
          : 'Hành động này sẽ xóa vĩnh viễn tag khỏi danh mục.',
      confirmLabel: 'Xóa vĩnh viễn',
    })
    if (!confirmed) return

    try {
      await deleteTagMutation.mutateAsync(tagId)
      showToast(`Đã xóa tag #${tagName}!`)
      if (selectedTag === tagName) {
        setSelectedTag('ALL')
      }
    } catch (err: any) {
      showToast(err.message || 'Không thể xóa tag', 'error')
    }
  }

  /**
   * Import dịch vụ từ file CSV / Excel. Cột:
   *   Tên dịch vụ | Nhóm | Giá | Hoa hồng (%, VD 10 hoặc 0.1) | Thời lượng (phút)
   */
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    let rows: Record<string, unknown>[] = []
    try {
      const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' })
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' })
    } catch {
      showToast('Không đọc được file. Hãy chọn file CSV hoặc Excel hợp lệ!', 'error')
      return
    }

    const normalizeKey = (k: string) =>
      k.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '')
    const pick = (row: Record<string, unknown>, keys: string[]): unknown => {
      for (const [k, v] of Object.entries(row)) {
        if (keys.includes(normalizeKey(k))) return v
      }
      return ''
    }
    const toNumber = (v: unknown) =>
      Number(String(v).replace(/[^\d.,-]/g, '').replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'))

    const newGroups: NhomDichVu[] = []
    const upserts: DichVu[] = []
    const errors: { dong: number; loi: string }[] = []
    const allGroups = [...groups]

    rows.forEach((row, idx) => {
      const dong = idx + 2
      const ten = String(pick(row, ['tendichvu', 'ten', 'dichvu', 'name'])).trim()
      const tenNhom = String(pick(row, ['nhom', 'nhomdichvu', 'group'])).trim() || 'Khác'
      const gia = toNumber(pick(row, ['gia', 'gianiemyet', 'price']))
      const hhRaw = toNumber(pick(row, ['hoahong', 'tylehh', 'tylehoahong', 'commission']))
      const thoiLuongRaw = toNumber(pick(row, ['thoiluong', 'thoiluongphut', 'phut', 'duration']))

      if (!ten) return errors.push({ dong, loi: 'Thiếu tên dịch vụ' })
      if (String(pick(row, ['gia', 'gianiemyet', 'price'])).trim() === '' || !Number.isFinite(gia) || gia < 0)
        return errors.push({ dong, loi: `Giá không hợp lệ: "${String(pick(row, ['gia', 'gianiemyet', 'price']))}"` })
      const tyLeHh = !Number.isFinite(hhRaw) || hhRaw === 0 ? 0.1 : hhRaw > 1 ? hhRaw / 100 : hhRaw
      if (tyLeHh < 0 || tyLeHh > 1) return errors.push({ dong, loi: 'Hoa hồng phải từ 0–100%' })

      let group = allGroups.find((g) => !g.da_xoa && g.ten_nhom.trim().toLowerCase() === tenNhom.toLowerCase())
      if (!group) {
        group = { id: `nhom-${Date.now()}-${allGroups.length}`, ten_nhom: tenNhom, thu_tu: allGroups.length + 1, da_xoa: false }
        allGroups.push(group)
        newGroups.push(group)
      }

      const groupId = group.id
      const existing = services.find(
        (s) => !s.da_xoa && s.nhom_dich_vu_id === groupId && s.ten_dich_vu.trim().toLowerCase() === ten.toLowerCase()
      )
      upserts.push({
        id: existing?.id || `dv-${Date.now()}-${idx}`,
        nhom_dich_vu_id: groupId,
        ten_dich_vu: ten,
        gia_niem_yet: Math.round(gia),
        ty_le_hh: Math.round(tyLeHh * 10000) / 10000,
        thoi_luong_phut: Number.isFinite(thoiLuongRaw) && thoiLuongRaw > 0 ? Math.round(thoiLuongRaw) : 45,
        da_xoa: false,
      })
    })

    const report = {
      timestamp: new Date().toISOString(),
      action: 'CSV_IMPORT_DICH_VU',
      file: file.name,
      total_records_processed: rows.length,
      total_imported: upserts.length,
      total_errors: errors.length,
      imported_ids: upserts.map((s) => s.id),
      new_group_ids: newGroups.map((g) => g.id),
      errors,
    }

    if (upserts.length > 0) {
      try {
        await saveServicesMutation.mutateAsync({ services: upserts, groups: newGroups })
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Lỗi Import CSV', 'error')
        return
      }
    }
    setImportReport(JSON.stringify(report, null, 2))
    showToast(
      `Import ${upserts.length}/${rows.length} dịch vụ${errors.length ? ` — ${errors.length} dòng lỗi (xem report)` : ''}`,
      errors.length ? 'error' : 'success'
    )
  }

  const activeServices = (services || []).filter((s) => s && !s.da_xoa)
  const activeGroups = (groups || []).filter((g) => g && !g.da_xoa)

  const allExistingTags = Array.from(
    new Set(
      activeServices.flatMap((s) => s.tags || []).filter(Boolean)
    )
  )

  const allAvailableTags = Array.from(
    new Set([
      ...serverTags.map((t) => t.name),
      ...allExistingTags,
    ])
  )

  const filteredServices = activeServices.filter((s) => {
    if (selectedGroup !== 'ALL' && s.nhom_dich_vu_id !== selectedGroup) {
      return false
    }
    if (selectedTag !== 'ALL') {
      const itemTags = s.tags || []
      if (!itemTags.includes(selectedTag)) return false
    }
    if (serviceSearchTerm.trim()) {
      const q = serviceSearchTerm.trim().toLowerCase()
      const matchName = s.ten_dich_vu.toLowerCase().includes(q)
      const matchTag = (s.tags || []).some(t => t.toLowerCase().includes(q))
      if (!matchName && !matchTag) return false
    }
    return true
  })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Page Header with Breadcrumb */}
      <div className="ts-card p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-page-header">
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="ts-breadcrumb">
                <li>
                  <Link href="/danh-muc">Danh mục</Link>
                </li>
                <li className="ts-breadcrumb__sep">
                  <ChevronRight />
                </li>
                <li aria-current="page">Dịch Vụ & Sản Phẩm</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">
              Danh Mục Dịch Vụ & Sản Phẩm
            </h1>
            <p className="ts-page-header__meta">
              Quản lý menu dịch vụ salon, bảng giá niêm yết, phân loại sản phẩm, gắn tag và hoa hồng kỹ thuật viên.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <label
              title="Cột: Tên dịch vụ | Giá | Hoa hồng (%) | Thời lượng (phút)"
              className={`ts-btn ts-btn--secondary ${saveServicesMutation.isPending ? 'opacity-50 pointer-events-none' : ''
                }`}
            >
              <FileSpreadsheet />
              <span>Import CSV</span>
              <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImportFile} />
            </label>

            <Link href="/danh-muc/nhom-dich-vu" className="ts-btn ts-btn--secondary">
              <Boxes />
              <span>Quản Lý Loại Dịch Vụ</span>
            </Link>

            <button
              onClick={() => {
                setNewServiceName('')
                setNewServicePrice(200000)
                setNewServiceCommission(0.10)
                setNewServiceTags([])
                setNewTagInput('')
                setNewServiceGroupId(activeGroups[0]?.id || 'nhom-nail')
                setShowAddService(true)
              }}
              disabled={saveServicesMutation.isPending}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Thêm Dịch Vụ / Sản Phẩm</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Filters & Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Tìm theo tên dịch vụ hoặc #tag phân loại..."
              value={serviceSearchTerm}
              onChange={(e) => setServiceSearchTerm(e.target.value)}
              className="ts-input pl-9 text-sm w-full"
            />
            <span className="absolute left-3 top-2.5 text-muted pointer-events-none text-xs">🔍</span>
            {serviceSearchTerm && (
              <button
                onClick={() => setServiceSearchTerm('')}
                className="absolute right-3 top-2.5 text-xs text-muted hover:text-foreground cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Group Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              onClick={() => setSelectedGroup('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${selectedGroup === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                }`}
            >
              Tất cả loại
            </button>
            {activeGroups.map((g) => (
              <button
                key={g.id}
                onClick={() => setSelectedGroup(g.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${selectedGroup === g.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                  }`}
              >
                {g.ten_nhom}
              </button>
            ))}
          </div>
        </div>

        {/* Tag Filters Row */}
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          <span className="text-muted font-bold text-[11px] flex items-center gap-1 shrink-0 mr-1">
            <Tag className="w-3.5 h-3.5 text-amber-500" />
            Lọc theo tag:
          </span>
          <button
            onClick={() => setSelectedTag('ALL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${selectedTag === 'ALL'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
              }`}
          >
            Tất cả tag
          </button>
          {allAvailableTags.map((tag) => {
            const count = activeServices.filter((s) => (s.tags || []).includes(tag)).length
            return (
              <button
                key={tag}
                onClick={() => setSelectedTag(selectedTag === tag ? 'ALL' : tag)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1 ${selectedTag === tag
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-amber-50 hover:border-amber-300'
                  }`}
              >
                <span>#{tag}</span>
                {count > 0 && <span className="opacity-70 text-[9px] font-mono">({count})</span>}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setShowManageTagsModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer ml-auto shadow-2xs"
            title="Quản lý thẻ tags (Tạo / Sửa / Xóa)"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Quản Lý Tags</span>
          </button>
        </div>
      </div>

      {/* CSV Import Report JSON Display */}
      {importReport && (
      <div className="ts-card space-y-2 border border-emerald-300 shadow-2xs">
        <div className="flex items-center justify-between text-[var(--success-text)] font-bold text-xs">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Báo Cáo Import CSV</span>
          </span>
          <button
            onClick={() => setImportReport(null)}
            className="ts-btn ts-btn--ghost ts-btn--sm"
          >
            Đóng báo cáo
          </button>
        </div>
        <pre className="text-xs font-sans bg-[var(--surface-subtle)] p-3 rounded-lg border border-[var(--border)] overflow-x-auto text-[var(--ink)]">
          {importReport}
        </pre>
      </div>
    )
  }

  {/* 4. Services Table Card */ }
  <div className="ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
    <div className="ts-table-card__head">
      <div>
        <h2 className="ts-table-card__title">Menu Dịch Vụ Niêm Yết</h2>
        <p className="ts-table-card__desc">
          Bảng giá dịch vụ, thời lượng thực hiện và tỷ lệ hoa hồng chi trả cho kỹ thuật viên
        </p>
      </div>
      <div className="text-xs text-[var(--ink-muted)]">
        Hiển thị <strong>{filteredServices.length}</strong> dịch vụ
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="ts-table">
        <thead>
          <tr>
            <th>Tên Dịch Vụ / Sản Phẩm</th>
            <th>Danh Mục</th>
            <th>Tags Phân Loại</th>
            <th className="is-num">Giá Niêm Yết</th>
            <th className="is-num">Hoa Hồng Thợ</th>
            <th className="is-num">Thời Lượng</th>
            <th className="text-center">Thao Tác</th>
          </tr>
        </thead>
        <tbody>
          {filteredServices.map((s) => {
            const grpName = groups.find((g) => g.id === s.nhom_dich_vu_id)?.ten_nhom || 'Khác'
            return (
              <tr key={s.id}>
                <td>
                  <div className="font-bold text-[var(--ink)]">{s.ten_dich_vu}</div>
                </td>
                <td>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {grpName}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-1 flex-wrap">
                    {s.tags && s.tags.length > 0 ? (
                      s.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                        >
                          #{t}
                        </span>
                      ))
                    ) : (
                      <span className="text-muted text-[10px] italic">Chưa gắn tag</span>
                    )}
                  </div>
                </td>
                <td className="is-num font-bold text-[var(--ink)]">
                  {formatVND(s.gia_niem_yet || 0)} đ
                </td>
                <td className="is-num font-bold text-[var(--success-text)]">
                  {((s.ty_le_hh || 0) * 100).toFixed(0)}%
                </td>
                <td className="is-num is-muted">
                  {s.thoi_luong_phut || 45} phút
                </td>
                <td className="text-center">
                  <div className="inline-flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingService({ ...s, tags: s.tags || [] })
                        setEditTagInput('')
                      }}
                      className="ts-btn ts-btn--ghost ts-btn--sm"
                      title="Sửa thông tin dịch vụ / sản phẩm"
                    >
                      <Edit3 />
                      <span>Sửa</span>
                    </button>
                    <button
                      onClick={() => handleSoftDeleteService(s.id)}
                      className="ts-btn ts-btn--danger ts-btn--sm"
                      title="Xóa khỏi menu"
                    >
                      <Trash2 />
                      <span>Xóa</span>
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}

          {filteredServices.length === 0 && (
            <tr>
              <td colSpan={7} className="ts-table__empty">
                Không tìm thấy dịch vụ hoặc sản phẩm nào phù hợp. Bấm nút &quot;Thêm Dịch Vụ / Sản Phẩm&quot; ở trên để tạo mới.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>

  {/* 5. Modal ADD Service */ }
  {
    showAddService && (
      <div className="ts-modal-backdrop">
        <div className="ts-modal-dialog p-6 max-w-lg w-full space-y-4">
          <h3 className="text-base font-bold text-[var(--ink)]">Thêm Dịch Vụ / Sản Phẩm Mới</h3>
          <div className="space-y-4">
            <div className="ts-field">
              <label className="ts-field__label">
                Tên Dịch Vụ / Sản Phẩm <span className="text-[var(--danger)]">*</span>
              </label>
              <input
                type="text"
                placeholder="Ví dụ: Sơn Gel Mèo Mắt Mới hoặc Dầu Dưỡng Móng..."
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
                className="ts-input"
                autoFocus
              />
            </div>

            {/* Danh mục phân loại */}
            <div className="ts-field">
              <label className="ts-field__label">Danh Mục Phân Loại</label>
              <select
                value={newServiceGroupId}
                onChange={(e) => setNewServiceGroupId(e.target.value)}
                className="ts-input font-bold"
              >
                {activeGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.ten_nhom}
                  </option>
                ))}
              </select>
            </div>

            {/* Gắn Tag Phân Loại */}
            <div className="ts-field space-y-2">
              <label className="ts-field__label flex items-center justify-between">
                <span>Gắn Tag Phân Loại</span>
                <span className="text-[10px] text-muted font-normal">Chọn gợi ý hoặc gõ tag mới</span>
              </label>

              {/* Tag suggestions */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {allAvailableTags.map((tag) => {
                  const isSelected = newServiceTags.includes(tag)
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => {
                        if (isSelected) {
                          setNewServiceTags(newServiceTags.filter((t) => t !== tag))
                        } else {
                          setNewServiceTags([...newServiceTags, tag])
                        }
                      }}
                      className={`px-2 py-0.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${isSelected
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-300'
                        }`}
                    >
                      {isSelected ? '✓ ' : '+ '}#{tag}
                    </button>
                  )
                })}
              </div>

              {/* Custom tag input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Gõ tag mới (VD: Dưỡng móng, Serum) & Enter..."
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const val = newTagInput.trim().replace(/^#/, '')
                      if (val && !newServiceTags.includes(val)) {
                        setNewServiceTags([...newServiceTags, val])
                        setNewTagInput('')
                      }
                    }
                  }}
                  className="ts-input text-xs flex-1"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = newTagInput.trim().replace(/^#/, '')
                    if (val && !newServiceTags.includes(val)) {
                      setNewServiceTags([...newServiceTags, val])
                      setNewTagInput('')
                    }
                  }}
                  className="ts-btn ts-btn--secondary ts-btn--sm shrink-0"
                >
                  Thêm Tag
                </button>
              </div>

              {/* Selected tags badges */}
              {newServiceTags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] text-muted font-semibold">Đã gắn:</span>
                  {newServiceTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-md text-[11px] font-bold"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => setNewServiceTags(newServiceTags.filter((t) => t !== tag))}
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="ts-field">
                <label className="ts-field__label">Giá Niêm Yết (VND)</label>
                <input
                  type="text"
                  placeholder="100.000"
                  value={formatVND(newServicePrice)}
                  onChange={(e) => setNewServicePrice(parseVND(e.target.value))}
                  className="ts-input ts-num font-bold"
                />
              </div>
              <div className="ts-field">
                <label className="ts-field__label">Tỷ Lệ Hoa Hồng</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  value={newServiceCommission}
                  onChange={(e) => setNewServiceCommission(Number(e.target.value))}
                  className="ts-input ts-num font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <button
              onClick={() => setShowAddService(false)}
              disabled={saveServicesMutation.isPending}
              className="ts-btn ts-btn--ghost"
            >
              Hủy
            </button>
            <button
              onClick={handleAddService}
              disabled={saveServicesMutation.isPending}
              className="ts-btn ts-btn--primary"
            >
              {saveServicesMutation.isPending ? 'Đang lưu…' : 'Lưu Dịch Vụ'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  {/* 6. Modal EDIT Service */ }
  {
    editingService && (
      <div className="ts-modal-backdrop">
        <div className="ts-modal-dialog p-6 max-w-lg w-full space-y-4">
          <h3 className="text-base font-bold text-[var(--ink)]">
            Sửa Dịch Vụ / Sản Phẩm: {editingService.ten_dich_vu}
          </h3>
          <div className="space-y-4">
            <div className="ts-field">
              <label className="ts-field__label">
                Tên Dịch Vụ / Sản Phẩm <span className="text-[var(--danger)]">*</span>
              </label>
              <input
                type="text"
                value={editingService.ten_dich_vu}
                onChange={(e) => setEditingService({ ...editingService, ten_dich_vu: e.target.value })}
                className="ts-input"
                autoFocus
              />
            </div>

            {/* Danh mục phân loại */}
            <div className="ts-field">
              <label className="ts-field__label">Danh Mục Phân Loại</label>
              <select
                value={editingService.nhom_dich_vu_id || activeGroups[0]?.id || ''}
                onChange={(e) => setEditingService({ ...editingService, nhom_dich_vu_id: e.target.value })}
                className="ts-input font-bold"
              >
                {activeGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.ten_nhom}
                  </option>
                ))}
              </select>
            </div>

            {/* Gắn Tag Phân Loại trong Edit */}
            <div className="ts-field space-y-2">
              <label className="ts-field__label flex items-center justify-between">
                <span>Gắn Tag Phân Loại</span>
                <span className="text-[10px] text-muted font-normal">Chọn gợi ý hoặc gõ tag mới</span>
              </label>

              {/* Tag suggestions */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {allAvailableTags.map((tag) => {
                  const currentTags = editingService.tags || []
                  const isSelected = currentTags.includes(tag)
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => {
                        if (isSelected) {
                          setEditingService({ ...editingService, tags: currentTags.filter((t) => t !== tag) })
                        } else {
                          setEditingService({ ...editingService, tags: [...currentTags, tag] })
                        }
                      }}
                      className={`px-2 py-0.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${isSelected
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-300'
                        }`}
                    >
                      {isSelected ? '✓ ' : '+ '}#{tag}
                    </button>
                  )
                })}
              </div>

              {/* Custom tag input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Gõ tag mới & Enter..."
                  value={editTagInput}
                  onChange={(e) => setEditTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const val = editTagInput.trim().replace(/^#/, '')
                      const currentTags = editingService.tags || []
                      if (val && !currentTags.includes(val)) {
                        setEditingService({ ...editingService, tags: [...currentTags, val] })
                        setEditTagInput('')
                      }
                    }
                  }}
                  className="ts-input text-xs flex-1"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = editTagInput.trim().replace(/^#/, '')
                    const currentTags = editingService.tags || []
                    if (val && !currentTags.includes(val)) {
                      setEditingService({ ...editingService, tags: [...currentTags, val] })
                      setEditTagInput('')
                    }
                  }}
                  className="ts-btn ts-btn--secondary ts-btn--sm shrink-0"
                >
                  Thêm Tag
                </button>
              </div>

              {/* Selected tags badges */}
              {(editingService.tags || []).length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] text-muted font-semibold">Đã gắn:</span>
                  {(editingService.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-md text-[11px] font-bold"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const currentTags = editingService.tags || []
                          setEditingService({ ...editingService, tags: currentTags.filter((t) => t !== tag) })
                        }}
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="ts-field">
                <label className="ts-field__label">Giá Niêm Yết (VND)</label>
                <input
                  type="text"
                  placeholder="100.000"
                  value={formatVND(editingService.gia_niem_yet)}
                  onChange={(e) =>
                    setEditingService({ ...editingService, gia_niem_yet: parseVND(e.target.value) })
                  }
                  className="ts-input ts-num font-bold"
                />
              </div>
              <div className="ts-field">
                <label className="ts-field__label">Tỷ Lệ Hoa Hồng</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  value={editingService.ty_le_hh}
                  onChange={(e) =>
                    setEditingService({ ...editingService, ty_le_hh: Number(e.target.value) })
                  }
                  className="ts-input ts-num font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <button
              onClick={() => setEditingService(null)}
              disabled={saveServicesMutation.isPending}
              className="ts-btn ts-btn--ghost"
            >
              Hủy
            </button>
            <button
              onClick={handleUpdateService}
              disabled={saveServicesMutation.isPending}
              className="ts-btn ts-btn--primary"
            >
              {saveServicesMutation.isPending ? 'Đang cập nhật…' : 'Cập Nhật Dịch Vụ'}
            </button>
          </div>
        </div>
      </div>
    )
  }

      {/* 7. Modal QUẢN LÝ TAGS PHÂN LOẠI */}
      {showManageTagsModal && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-5 sm:p-6 max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-50 dark:bg-amber-950/50 text-amber-600 rounded-xl border border-amber-200 dark:border-amber-800">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Quản Lý Thẻ Tag Phân Loại
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tạo mới, đổi tên hoặc xóa các tag gắn cho dịch vụ / sản phẩm
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowManageTagsModal(false)
                  setEditingTagId(null)
                  setEditingTagNameInput('')
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Thêm Tag Mới */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Thêm thẻ tag mới
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">#</span>
                  <input
                    type="text"
                    placeholder="VD: Dưỡng móng, Best Seller, Úp móng..."
                    value={newTagNameInput}
                    onChange={(e) => setNewTagNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleCreateTag()
                      }
                    }}
                    className="ts-input pl-7 text-xs w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCreateTag}
                  disabled={createTagMutation.isPending || !newTagNameInput.trim()}
                  className="ts-btn ts-btn--primary ts-btn--sm shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{createTagMutation.isPending ? 'Đang thêm...' : 'Thêm Tag'}</span>
                </button>
              </div>
            </div>

            {/* Danh sách các Tags */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold">Danh sách thẻ tag ({serverTags.length})</span>
                <span className="text-[11px]">Bấm biểu tượng để sửa hoặc xóa</span>
              </div>

              <div className="max-h-[320px] overflow-y-auto space-y-2 pr-1 divide-y divide-slate-100 dark:divide-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-900/50">
                {serverTags.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Chưa có thẻ tag nào được tạo. Nhập tên ở trên để thêm tag mới.
                  </div>
                ) : (
                  serverTags.map((t) => {
                    const usageCount = activeServices.filter((s) => (s.tags || []).includes(t.name)).length
                    const isEditing = editingTagId === t.id

                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between py-2 px-2 hover:bg-white dark:hover:bg-slate-800/80 rounded-lg transition-colors gap-2"
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-xs font-bold text-amber-500">#</span>
                            <input
                              type="text"
                              value={editingTagNameInput}
                              onChange={(e) => setEditingTagNameInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleSaveEditTag(t.id)
                                } else if (e.key === 'Escape') {
                                  setEditingTagId(null)
                                }
                              }}
                              className="ts-input py-1 text-xs flex-1 font-bold"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditTag(t.id)}
                              disabled={updateTagMutation.isPending}
                              className="p-1.5 bg-emerald-500 text-white hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Lưu thay đổi"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTagId(null)}
                              className="p-1.5 bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Hủy"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-md">
                                #{t.name}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                ({usageCount} dịch vụ)
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditTag(t.id, t.name)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                                title="Đổi tên tag"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTag(t.id, t.name)}
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                                title="Xóa tag"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowManageTagsModal(false)
                  setEditingTagId(null)
                  setEditingTagNameInput('')
                }}
                className="ts-btn ts-btn--secondary ts-btn--sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div >
  )
}

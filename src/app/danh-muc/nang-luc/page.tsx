'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { UserCheck, ShieldAlert, ChevronRight, Layers } from 'lucide-react'
import {
  getCurrentUser,
  NhanVien,
  NhomDichVu,
  NangLucNhanVien,
  addSystemLog,
} from '@/lib/bill-store'
import { useStaffQuery, useServicesQuery, useSkillMatrixQuery, useSaveSkillMatrixMutation } from '@/hooks/use-queries'
import { useToast } from '@/components/ui/Toast'

const LEVEL_CONFIG = {
  chua_biet: { label: '—', badgeClass: 'ts-badge--neutral' },
  dang_hoc: { label: 'Đang học', badgeClass: 'ts-badge--warning' },
  lam_duoc: { label: 'Làm được', badgeClass: 'ts-badge--info' },
  thanh_thao: { label: 'Thành thạo', badgeClass: 'ts-badge--success' },
}

export default function SkillMatrixPage() {
  const { data: serverStaff } = useStaffQuery()
  const { data: serverServices } = useServicesQuery()
  const { data: serverSkills } = useSkillMatrixQuery()
  const saveSkillMatrixMutation = useSaveSkillMatrixMutation()

  const [currentUser, setCurrentUser] = useState<any>(null)
  const [activeRole, setActiveRole] = useState<string>('ky_thuat_vien')

  const [staffList, setStaffList] = useState<NhanVien[]>([])
  const [serviceGroups, setServiceGroups] = useState<NhomDichVu[]>([])
  const [skills, setSkills] = useState<NangLucNhanVien[]>([])

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  useEffect(() => {
    if (serverStaff) {
      setStaffList(serverStaff.filter((nv) => nv.dang_lam_viec))
    }
  }, [serverStaff])

  useEffect(() => {
    if (serverServices?.groups) {
      setServiceGroups(serverServices.groups.filter((g) => !g.da_xoa))
    }
  }, [serverServices])

  useEffect(() => {
    if (serverSkills) {
      setSkills(serverSkills)
    }
  }, [serverSkills])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const user = getCurrentUser()
      setCurrentUser(user)
      if (user) {
        setActiveRole(user.vai_tro)
      }
    }

    const handleRoleUpdate = (e: any) => setActiveRole(e.detail)
    window.addEventListener('current_role_updated', handleRoleUpdate)
    return () => {
      window.removeEventListener('current_role_updated', handleRoleUpdate)
    }
  }, [])

  const getSkillLevel = (nvId: string, nhomId: string): 'chua_biet' | 'dang_hoc' | 'lam_duoc' | 'thanh_thao' => {
    const s = skills.find((item) => item.nhan_vien_id === nvId && item.nhom_dich_vu_id === nhomId)
    return s ? s.cap_do : 'chua_biet'
  }

  const isOwner = activeRole === 'chu_tiem'

  const handleCycleSkill = (nvId: string, nhomId: string) => {
    if (!isOwner) {
      showToast('Chỉ có Chủ tiệm mới có quyền sửa đổi ma trận năng lực!')
      return
    }

    const currentLevel = getSkillLevel(nvId, nhomId)
    let nextLevel: 'chua_biet' | 'dang_hoc' | 'lam_duoc' | 'thanh_thao' = 'chua_biet'

    if (currentLevel === 'chua_biet') nextLevel = 'dang_hoc'
    else if (currentLevel === 'dang_hoc') nextLevel = 'lam_duoc'
    else if (currentLevel === 'lam_duoc') nextLevel = 'thanh_thao'
    else if (currentLevel === 'thanh_thao') nextLevel = 'chua_biet'

    let updatedSkills: NangLucNhanVien[] = []
    const existingIndex = skills.findIndex((s) => s.nhan_vien_id === nvId && s.nhom_dich_vu_id === nhomId)

    if (existingIndex > -1) {
      updatedSkills = skills.map((s, idx) => {
        if (idx === existingIndex) {
          return { ...s, cap_do: nextLevel }
        }
        return s
      })
    } else {
      const newSkill: NangLucNhanVien = {
        id: `sk-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        nhan_vien_id: nvId,
        nhom_dich_vu_id: nhomId,
        cap_do: nextLevel,
      }
      updatedSkills = [...skills, newSkill]
    }

    setSkills(updatedSkills)
    saveSkillMatrixMutation.mutate(updatedSkills)

    const staffName = staffList.find((st) => st.id === nvId)?.ho_ten || nvId
    const groupName = serviceGroups.find((g) => g.id === nhomId)?.ten_nhom || nhomId
    const levelName = LEVEL_CONFIG[nextLevel].label

    addSystemLog({
      action: 'SUA_NANG_LUC',
      mo_ta: `Thay đổi năng lực nhân viên ${staffName} ở nhóm ${groupName} sang mức "${levelName}"`,
      nguoi_thuc_hien: currentUser?.ho_ten || 'Chủ tiệm',
      vai_tro: 'chu_tiem',
      doi_tuong_id: nvId,
    })

    showToast(`Đã cập nhật năng lực ${staffName} nhóm ${groupName} -> ${levelName}`)
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header with Breadcrumb */}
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
                <li aria-current="page">Năng Lực Nhân Viên</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">
              Ma Trận Năng Lực Kỹ Thuật Viên
            </h1>
            <p className="ts-page-header__meta">
              Phân loại trình độ theo từng nhóm dịch vụ chuyên môn. Bấm vào ô cấp bậc để chuyển tiếp mức độ thạo nghề.
            </p>
          </div>

          <div className="ts-page-header__actions">
            {!isOwner && (
              <span className="ts-badge ts-badge--warning">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Chế độ chỉ xem (Chủ tiệm sửa)</span>
              </span>
            )}
            {isOwner && (
              <span className="ts-badge ts-badge--success">
                <span>Chế độ phân cấp Chủ tiệm</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Helper Legend Card */}
      <div className="ts-card border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-[var(--ink-secondary)]">Chú thích các cấp năng lực:</span>
          {Object.entries(LEVEL_CONFIG).map(([key, config]) => (
            <span key={key} className={`ts-badge ${config.badgeClass} text-xs font-semibold`}>
              {config.label}
            </span>
          ))}
        </div>
        <div className="text-xs text-[var(--ink-muted)]">
          Bấm vào ô để xoay vòng: <em>— → Đang học → Làm được → Thành thạo</em>
        </div>
      </div>

      {/* 3. Matrix Table Card */}
      <div className="ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-table-card__head">
          <div>
            <h2 className="ts-table-card__title">Bảng Ma Trận Năng Lực Nhân Sự</h2>
            <p className="ts-table-card__desc">
              Ánh xạ từng kỹ thuật viên với các phân loại dịch vụ trong menu salon
            </p>
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            <strong>{staffList.length}</strong> nhân sự × <strong>{serviceGroups.length}</strong> nhóm dịch vụ
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th className="w-52">Nhân Viên</th>
                <th className="w-32 is-num">HH Mặc Định</th>
                {serviceGroups.map((g) => (
                  <th key={g.id} className="text-center min-w-[130px]">
                    {g.ten_nhom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staffList.map((nv) => (
                <tr key={nv.id}>
                  <td>
                    <div>
                      <div className="font-bold text-[var(--ink)]">{nv.ho_ten}</div>
                      <div className="text-[11px] is-muted">{nv.bac_tho}</div>
                    </div>
                  </td>
                  <td className="is-num font-bold text-[var(--success-text)]">
                    {((nv.ty_le_hh_mac_dinh || 0) * 100).toFixed(0)}%
                  </td>

                  {serviceGroups.map((g) => {
                    const level = getSkillLevel(nv.id, g.id)
                    const config = LEVEL_CONFIG[level]
                    return (
                      <td key={g.id} className="text-center p-2.5">
                        <button
                          type="button"
                          onClick={() => handleCycleSkill(nv.id, g.id)}
                          disabled={!isOwner}
                          className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                            isOwner
                              ? 'cursor-pointer hover:opacity-80 active:scale-95'
                              : 'cursor-not-allowed opacity-90'
                          } ${
                            level === 'chua_biet'
                              ? 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--border)]'
                              : level === 'dang_hoc'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning-text)] border border-[var(--warning-soft)]'
                              : level === 'lam_duoc'
                              ? 'bg-[var(--primary-soft)] text-[var(--primary-hover)] border border-[var(--primary-soft)]'
                              : 'bg-[var(--success-soft)] text-[var(--success-text)] border border-[var(--success-soft)] font-bold'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              level === 'chua_biet'
                                ? 'bg-slate-300'
                                : level === 'dang_hoc'
                                ? 'bg-amber-500'
                                : level === 'lam_duoc'
                                ? 'bg-blue-500'
                                : 'bg-emerald-600'
                            }`}
                          ></span>
                          <span>{config.label}</span>
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
              {staffList.length === 0 && (
                <tr>
                  <td colSpan={serviceGroups.length + 2} className="ts-table__empty">
                    Chưa có nhân viên nào đang hoạt động.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

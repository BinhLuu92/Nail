'use client'

import Link from 'next/link'
import {
  Boxes,
  Sparkles,
  UserCheck,
  Layers,
  Tag,
  Award,
  ChevronRight,
  FolderKanban,
  CheckCircle2,
  Target,
  Coins,
  Receipt,
} from 'lucide-react'
import { useServicesQuery, useStaffQuery, useVouchersQuery, useNhomDichVuQuery, useInventoryQuery, usePermissionsQuery, useCapBacQuery, useQuyTacKpiQuery, useDanhMucChiPhiQuery } from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { getCurrentUser, getStoredPermissions, defaultPermissions } from '@/lib/bill-store'

export default function CategoryHubPage() {
  const { data: servicesData, isLoading: loadingServices } = useServicesQuery()
  const { data: staffData, isLoading: loadingStaff } = useStaffQuery()
  const { data: vouchersData, isLoading: loadingVouchers } = useVouchersQuery()
  const { data: groupsData, isLoading: loadingGroups } = useNhomDichVuQuery()
  const { data: inventoryData, isLoading: loadingInventory } = useInventoryQuery()
  const { data: capBacData } = useCapBacQuery()
  const { data: kpiData } = useQuyTacKpiQuery()
  const { data: danhMucChiPhiData } = useDanhMucChiPhiQuery({ includeInactive: true })
  const { data: serverPermissions } = usePermissionsQuery()

  const currentUser = getCurrentUser()
  const currentRole = currentUser?.vai_tro || 'ky_thuat_vien'
  const activePermsMap = serverPermissions || getStoredPermissions()
  const rawPerms = activePermsMap?.[currentRole]
  const p = rawPerms?.permissions || rawPerms || defaultPermissions[currentRole] || {}

  const canAccess = currentRole === 'chu_tiem' || Boolean(p.quan_ly_dich_vu) || Boolean(p.quan_ly_nhan_vien)

  if (!canAccess) {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-surface rounded-2xl border border-line space-y-3">
        <h2 className="text-base font-extrabold text-rose-600 font-beauty">Không Có Quyền Truy Cập</h2>
        <p className="text-xs text-muted">Phân hệ Quản lý Danh mục chỉ dành cho Chủ tiệm và nhân sự được cấp quyền.</p>
        <Link href="/" className="ts-btn ts-btn--primary ts-btn--sm mt-2">
          Quay lại Trang Chủ
        </Link>
      </div>
    )
  }

  if (loadingServices || loadingStaff || loadingVouchers || loadingGroups || loadingInventory) {
    return <LoadingSpinner label="Đang tải danh mục hệ thống..." minHeight="min-h-[400px]" />
  }

  const activeServices = (servicesData?.services || []).filter((s) => !s.da_xoa)
  const activeGroups = groupsData || servicesData?.groups || []
  const activeStaff = (staffData || []).filter((s) => s.dang_lam_viec)
  const activeVouchers = vouchersData || []
  const activeSupplies = (inventoryData || []).filter((v: any) => !v.da_xoa)

  const categories = [
    {
      id: 'nhom-dich-vu',
      title: 'Danh Mục Loại Dịch Vụ',
      subtitle: 'Quản lý các loại dịch vụ (Nail chân, Nail tay, Lash, Spa)',
      description: 'Tạo, sửa, đổi thứ tự hiển thị và quản lý các loại dịch vụ salon (Nail chân, Nail tay, Lash, Spa...).',
      icon: Boxes,
      href: '/danh-muc/nhom-dich-vu',
      badge: `${activeGroups.length} loại dịch vụ`,
      badgeVariant: 'ts-badge--info',
      iconVariant: 'ts-chip-icon--violet',
      highlight: 'CSDL Riêng',
    },
    {
      id: 'dich-vu',
      title: 'Danh Mục Dịch Vụ',
      subtitle: 'Bảng menu dịch vụ & bảng giá',
      description: 'Quản lý danh mục dịch vụ spa, giá niêm yết, thời lượng thực hiện và tỷ lệ hoa hồng mặc định cho kỹ thuật viên.',
      icon: Sparkles,
      href: '/danh-muc/dich-vu',
      badge: `${activeServices.length} dịch vụ`,
      badgeVariant: 'ts-badge--primary',
      iconVariant: 'ts-chip-icon--primary',
    },
    {
      id: 'vat-tu',
      title: 'Danh Mục Vật Tư & Công Cụ',
      subtitle: 'Định mức tiêu hao & công cụ',
      description: 'Quản lý toàn bộ danh mục vật tư mỹ phẩm, dụng cụ tiêu hao, quy cách và đơn giá nhập kho salon.',
      icon: Boxes,
      href: '/danh-muc/vat-tu',
      badge: `${activeSupplies.length} vật tư`,
      badgeVariant: 'ts-badge--warning',
      iconVariant: 'ts-chip-icon--warning',
      highlight: 'Full CRUD',
    },
    {
      id: 'nhan-vien',
      title: 'Quản Lý Nhân Viên',
      subtitle: 'Hồ sơ nhân sự & thợ',
      description: 'Danh sách nhân sự, phân cấp bậc thợ (Master, Thợ chính, Thợ phụ), cài đặt lương cứng và tỷ lệ hoa hồng.',
      icon: UserCheck,
      href: '/danh-muc/nhan-vien',
      badge: `${activeStaff.length} nhân sự`,
      badgeVariant: 'ts-badge--success',
      iconVariant: 'ts-chip-icon--success',
    },
    {
      id: 'cap-bac',
      title: 'Cấp Bậc & Lương Theo Giờ',
      subtitle: 'Bảng giá lương 1h theo bậc',
      description: 'Khai báo danh mục cấp bậc thợ salon (Master, Thợ cứng, Thợ phụ) và định mức lương theo giờ (VNĐ/h).',
      icon: Award,
      href: '/danh-muc/cap-bac',
      badge: `${(capBacData || []).length} cấp bậc`,
      badgeVariant: 'ts-badge--warning',
      iconVariant: 'ts-chip-icon--warning',
      highlight: 'Lương 1 Giờ',
    },
    {
      id: 'quy-tac-kpi',
      title: 'Quy Tắc Tính KPI',
      subtitle: 'Tiêu chí thưởng hiệu suất',
      description: 'Cấu hình các chỉ tiêu thưởng KPI (theo Doanh số cá nhân, Giờ công chuyên cần, Số lượt khách) tự động tính vào lương.',
      icon: Target,
      href: '/danh-muc/kpi',
      badge: `${(kpiData || []).length} quy tắc`,
      badgeVariant: 'ts-badge--primary',
      iconVariant: 'ts-chip-icon--primary',
      highlight: 'Thưởng KPI',
    },
    {
      id: 'nang-luc',
      title: 'Năng Lực Nhân Viên',
      subtitle: 'Ma trận kỹ năng & hoa hồng riêng',
      description: 'Phân loại cấp độ thạo nghề theo từng nhóm dịch vụ và cấu hình tỷ lệ hoa hồng riêng cho kỹ thuật viên.',
      icon: Layers,
      href: '/danh-muc/nang-luc',
      badge: 'Ma trận kỹ năng',
      badgeVariant: 'ts-badge--info',
      iconVariant: 'ts-chip-icon--violet',
    },
    {
      id: 'voucher',
      title: 'Quản Lý Voucher',
      subtitle: 'Chương trình ưu đãi & mã giảm',
      description: 'Tạo mã voucher quà tặng, theo dõi giá trị quy đổi và quản lý lịch sử khách hàng áp dụng voucher.',
      icon: Tag,
      href: '/danh-muc/voucher',
      badge: `${activeVouchers.length} mã voucher`,
      badgeVariant: 'ts-badge--success',
      iconVariant: 'ts-chip-icon--success',
    },
    {
      id: 'chi-phi',
      title: 'Danh Mục Chi Phí Salon',
      subtitle: 'Tự khai báo khoản mục chi tiêu',
      description: 'Chủ tiệm tự khai báo, quản lý các danh mục chi phí vận hành (mặt bằng, điện nước, marketing, tiếp khách...) dùng cho sổ chi tiêu và sổ quỹ.',
      icon: Receipt,
      href: '/danh-muc/chi-phi',
      badge: `${(danhMucChiPhiData?.data || []).length} danh mục chi phí`,
      badgeVariant: 'ts-badge--warning',
      iconVariant: 'ts-chip-icon--warning',
      highlight: 'Tự Khai Báo',
    },
    {
      id: 'hang-khach-hang',
      title: 'Hạng Khách Hàng VIP',
      subtitle: 'Tiêu chuẩn phân cấp thành viên',
      description: 'Cấu hình các hạng thành viên (Đồng, Bạc, Vàng, VIP), thiết lập ngưỡng chi tiêu tích lũy và tỷ lệ ưu đãi.',
      icon: Award,
      href: '/admin/hang-khach-hang',
      badge: 'Phân cấp VIP',
      badgeVariant: 'ts-badge--warning',
      iconVariant: 'ts-chip-icon--warning',
    },
  ]

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Bar Chuẩn THESTORY Design System */}
      <div className="ts-card p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-page-header">
          <div>
            <div className="ts-page-header__eyebrow">
              <FolderKanban className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>HỆ THỐNG QUẢN LÝ DANH MỤC SALON</span>
            </div>
            <h1 className="ts-page-header__title">
              Quản Lý Danh Mục
            </h1>
            <p className="ts-page-header__meta">
              Quản lý tập trung toàn bộ danh mục nghiệp vụ: Dịch vụ, Nhóm dịch vụ, Vật tư & Công cụ, Nhân sự, Năng lực và Ưu đãi
            </p>
          </div>
          <div className="ts-page-header__actions">
            <span className="ts-badge ts-badge--info">
              Tổng cộng {categories.length} danh mục
            </span>
          </div>
        </div>
      </div>

      {/* 2. Grid of Categories - Thẻ chuẩn THESTORY Design System */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const Icon = cat.icon
          return (
            <Link
              key={cat.id}
              href={cat.href}
              className="group ts-card border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-[var(--primary)] hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div className="space-y-4">
                {/* Header Row */}
                <div className="flex items-start justify-between">
                  <div className={`ts-chip-icon ${cat.iconVariant} transition-transform duration-200 group-hover:scale-105`}>
                    <Icon />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {cat.highlight && (
                      <span className="ts-badge ts-badge--neutral text-[11px]">
                        {cat.highlight}
                      </span>
                    )}
                    <span className={`ts-badge ${cat.badgeVariant} text-[11px]`}>
                      {cat.badge}
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-1.5">
                  <h2 className="text-base font-bold text-[var(--ink)] group-hover:text-[var(--primary)] transition-colors">
                    {cat.title}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] font-medium">
                    {cat.subtitle}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
                    {cat.description}
                  </p>
                </div>
              </div>

              {/* Action Link Footer */}
              <div className="pt-3.5 mt-4 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-[var(--primary)]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <span>Quản lý danh mục</span>
                </span>
                <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

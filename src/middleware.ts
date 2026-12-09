import { NextResponse, type NextRequest } from 'next/server'
import { VaiTroEnum } from '@/types/database.types'

const ROLES: VaiTroEnum[] = ['chu_tiem', 'le_tan', 'ky_thuat_vien']

function readRole(request: NextRequest): string | null {
  const raw = request.cookies.get('ths_current_user')?.value
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw))
    if (parsed && typeof parsed === 'object' && 'vai_tro' in parsed) {
      const role = (parsed as { vai_tro: unknown }).vai_tro
      if (typeof role === 'string' && role.trim().length > 0) return role
    }
  } catch {}
  return null
}

function readPermissions(request: NextRequest, role: string | null): Record<string, boolean> | null {
  if (!role) return null
  const raw = request.cookies.get('ths_permissions')?.value
  if (!raw) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(raw))
    if (parsed && typeof parsed === 'object' && role in parsed) {
      const roleObj = parsed[role]
      const perms = roleObj?.permissions || roleObj
      if (perms && typeof perms === 'object') return perms
    }
  } catch {}
  return null
}

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname

  // Allow static assets, favicon, config-error page
  if (path.startsWith('/_next') || path === '/config-error' || path.includes('.')) {
    return NextResponse.next()
  }

  const role = readRole(request)

  // Chưa đăng nhập → về trang login (API do từng route tự xử lý)
  if (!role) {
    if (path !== '/login' && !path.startsWith('/api/')) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return NextResponse.next()
  }

  // Chủ tiệm có toàn quyền truy cập tất cả các route
  if (role === 'chu_tiem') {
    return NextResponse.next()
  }

  const perms = readPermissions(request, role)

  // 1. Phân quyền cho Kỹ thuật viên (ky_thuat_vien)
  if (role === 'ky_thuat_vien') {
    // Luôn cho phép xem Báo cáo đơn hàng và Doanh số cá nhân
    if (path === '/bao-cao/don-hang' || path.startsWith('/bao-cao/don-hang/')) {
      return NextResponse.next()
    }
    if (path === '/doanh-so-ca-nhan' || path.startsWith('/doanh-so-ca-nhan/')) {
      return NextResponse.next()
    }

    // Quản lý Bill: Cho phép truy cập /bill nếu có quyền tao_su_bill (hoặc chưa có cookie permissions để client tự kiểm tra)
    if (path.startsWith('/bill')) {
      if (path.startsWith('/bill/cua-toi') || path.startsWith('/bill/tao')) {
        return NextResponse.next()
      }
      // Nếu có cấu hình rõ ràng tao_su_bill === false thì chuyển về bill của tôi
      if (perms && perms.tao_su_bill === false) {
        const url = request.nextUrl.clone()
        url.pathname = '/bill/cua-toi'
        return NextResponse.redirect(url)
      }
      return NextResponse.next()
    }

    // Báo cáo doanh thu & tài chính tổng: chỉ cho phép nếu có quyền xem_bao_cao_tong
    if (path === '/bao-cao' || path.startsWith('/bao-cao/loi-nhuan')) {
      if (!perms?.xem_bao_cao_tong) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.searchParams.set('unauthorized', '1')
        return NextResponse.redirect(url)
      }
    }

    // Các phân hệ nghiệp vụ: Cho phép nếu được cấp quyền hoặc chưa cache cookie
    if (path.startsWith('/khach-hang') && perms && perms.quan_ly_khach_hang === false) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      url.searchParams.set('unauthorized', '1')
      return NextResponse.redirect(url)
    }
    if (path.startsWith('/kho') && perms && perms.quan_ly_kho === false) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      url.searchParams.set('unauthorized', '1')
      return NextResponse.redirect(url)
    }
    if (path.startsWith('/ca-lam-viec') && perms && perms.quan_ly_ca === false) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      url.searchParams.set('unauthorized', '1')
      return NextResponse.redirect(url)
    }
    if (path.startsWith('/danh-muc') && perms && perms.quan_ly_dich_vu === false && perms.quan_ly_nhan_vien === false) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      url.searchParams.set('unauthorized', '1')
      return NextResponse.redirect(url)
    }

    // Các route quản trị nhạy cảm: Chặn nếu không có quyền quản lý tài khoản
    const adminRoutes = ['/admin', '/chi-tieu-chu', '/cai-dat']
    if (adminRoutes.some((prefix) => path.startsWith(prefix))) {
      if (!perms?.quan_ly_tai_khoan && !perms?.quan_ly_chi_tieu_chu) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.searchParams.set('unauthorized', '1')
        return NextResponse.redirect(url)
      }
    }
  }

  // 2. Phân quyền cho Lễ tân (le_tan)
  if (role === 'le_tan') {
    // Báo cáo đơn hàng: Lễ tân luôn được phép
    if (path === '/bao-cao/don-hang' || path.startsWith('/bao-cao/don-hang/')) {
      return NextResponse.next()
    }

    // Báo cáo doanh thu & tài chính tổng: chỉ cho phép nếu có quyền xem_bao_cao_tong
    if (path === '/bao-cao' || path.startsWith('/bao-cao/loi-nhuan')) {
      if (!perms?.xem_bao_cao_tong) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.searchParams.set('unauthorized', '1')
        return NextResponse.redirect(url)
      }
    }

    // Quản trị nhạy cảm: Chặn nếu không có quyền
    const adminRoutes = ['/admin', '/cai-dat', '/chi-tieu-chu']
    if (adminRoutes.some((prefix) => path.startsWith(prefix))) {
      if (!perms?.quan_ly_tai_khoan && !perms?.quan_ly_chi_tieu_chu) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.searchParams.set('unauthorized', '1')
        return NextResponse.redirect(url)
      }
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

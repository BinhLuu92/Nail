import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { defaultPermissions, defaultRoleItems, RoleItem } from '@/lib/bill-store'

export const GET = withLogging('/api/permissions', 'GET_PERMISSIONS', async () => {
  const roleMap: Record<string, any> = {}

  // Fill defaults first
  for (const item of defaultRoleItems) {
    roleMap[item.vai_tro] = {
      vai_tro: item.vai_tro,
      ten_vai_tro: item.ten_vai_tro,
      mo_ta: item.mo_ta || '',
      is_system: Boolean(item.is_system),
      ...item.permissions,
    }
  }

  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM permissions')
    if (Array.isArray(rows) && rows.length > 0) {
      for (const r of rows) {
        if (!r.vai_tro) continue
        const roleKey = r.vai_tro
        const defaultTitle = roleKey === 'chu_tiem' ? 'Chủ Tiệm' : roleKey === 'le_tan' ? 'Lễ Tân' : roleKey === 'ky_thuat_vien' ? 'Kỹ Thuật Viên' : roleKey

        roleMap[roleKey] = {
          vai_tro: roleKey,
          ten_vai_tro: r.ten_vai_tro || defaultTitle,
          mo_ta: r.mo_ta || '',
          is_system: r.is_system !== undefined ? Boolean(r.is_system) : (roleKey === 'chu_tiem' || roleKey === 'le_tan' || roleKey === 'ky_thuat_vien'),
          xem_bao_cao_tong: Boolean(r.xem_bao_cao_tong),
          xem_doanh_so_ca_nhan: Boolean(r.xem_doanh_so_ca_nhan),
          tao_su_bill: Boolean(r.tao_su_bill),
          dien_thong_tin_hoan_tien: Boolean(r.dien_thong_tin_hoan_tien),
          xoa_bill: Boolean(r.xoa_bill),
          quan_ly_ca: Boolean(r.quan_ly_ca),
          quan_ly_khach_hang: Boolean(r.quan_ly_khach_hang),
          quan_ly_kho: Boolean(r.quan_ly_kho),
          quan_ly_dich_vu: Boolean(r.quan_ly_dich_vu),
          quan_ly_nhan_vien: Boolean(r.quan_ly_nhan_vien),
          quan_ly_tai_khoan: Boolean(r.quan_ly_tai_khoan),
          xem_log_he_thong: Boolean(r.xem_log_he_thong),
          quan_ly_chi_tieu_chu: roleKey === 'chu_tiem' ? true : Boolean(r.quan_ly_chi_tieu_chu),
        }
      }
    }
  } catch (err) {
    console.warn('Fallback to memory cache for permissions:', err)
  }

  const res = NextResponse.json(roleMap)
  try {
    res.cookies.set('ths_permissions', encodeURIComponent(JSON.stringify(roleMap)), {
      path: '/',
      maxAge: 86400,
      sameSite: 'lax',
    })
  } catch {}
  return res
})

export const POST = withLogging('/api/permissions', 'UPDATE_PERMISSIONS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const db = await getDb()

    // Handle single action e.g., DELETE_ROLE
    if (body && body.action === 'DELETE_ROLE' && body.vai_tro) {
      const targetRole = body.vai_tro
      if (['chu_tiem', 'le_tan', 'ky_thuat_vien'].includes(targetRole)) {
        return NextResponse.json({ error: 'Không thể xóa vai trò mặc định của hệ thống' }, { status: 400 })
      }
      await db.run('DELETE FROM permissions WHERE vai_tro = ?', [targetRole])
      return NextResponse.json({ success: true, message: `Đã xóa vai trò ${targetRole}` })
    }

    // Handle bulk save or single role upsert
    let rolesToSave: any[] = []
    if (Array.isArray(body)) {
      rolesToSave = body
    } else if (body && typeof body === 'object') {
      // Check if body is an array-like object of roles or dictionary of roles
      if (body.vai_tro) {
        rolesToSave = [body]
      } else {
        rolesToSave = Object.keys(body).map((key) => {
          const item = body[key]
          return {
            vai_tro: key,
            ...item,
          }
        })
      }
    }

    const stmt = await db.prepare(`
      INSERT INTO permissions (
        vai_tro, ten_vai_tro, mo_ta, is_system,
        xem_bao_cao_tong, xem_doanh_so_ca_nhan, tao_su_bill,
        dien_thong_tin_hoan_tien, xoa_bill, quan_ly_ca,
        quan_ly_khach_hang, quan_ly_kho, quan_ly_dich_vu,
        quan_ly_nhan_vien, quan_ly_tai_khoan, xem_log_he_thong,
        quan_ly_chi_tieu_chu
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(vai_tro) DO UPDATE SET
        ten_vai_tro = excluded.ten_vai_tro,
        mo_ta = excluded.mo_ta,
        is_system = excluded.is_system,
        xem_bao_cao_tong = excluded.xem_bao_cao_tong,
        xem_doanh_so_ca_nhan = excluded.xem_doanh_so_ca_nhan,
        tao_su_bill = excluded.tao_su_bill,
        dien_thong_tin_hoan_tien = excluded.dien_thong_tin_hoan_tien,
        xoa_bill = excluded.xoa_bill,
        quan_ly_ca = excluded.quan_ly_ca,
        quan_ly_khach_hang = excluded.quan_ly_khach_hang,
        quan_ly_kho = excluded.quan_ly_kho,
        quan_ly_dich_vu = excluded.quan_ly_dich_vu,
        quan_ly_nhan_vien = excluded.quan_ly_nhan_vien,
        quan_ly_tai_khoan = excluded.quan_ly_tai_khoan,
        xem_log_he_thong = excluded.xem_log_he_thong,
        quan_ly_chi_tieu_chu = excluded.quan_ly_chi_tieu_chu
    `)

    for (const r of rolesToSave) {
      if (!r || !r.vai_tro) continue
      const isSystem = ['chu_tiem', 'le_tan', 'ky_thuat_vien'].includes(r.vai_tro) ? 1 : (r.is_system ? 1 : 0)
      const tenVaiTro = r.ten_vai_tro || (r.vai_tro === 'chu_tiem' ? 'Chủ Tiệm' : r.vai_tro === 'le_tan' ? 'Lễ Tân' : r.vai_tro === 'ky_thuat_vien' ? 'Kỹ Thuật Viên' : r.vai_tro)
      const moTa = r.mo_ta || ''

      // Handle nested permissions or flat fields
      const p = r.permissions || r
      const isOwnerRole = r.vai_tro === 'chu_tiem'

      await stmt.run(
        r.vai_tro,
        tenVaiTro,
        moTa,
        isSystem,
        p.xem_bao_cao_tong ? 1 : 0,
        p.xem_doanh_so_ca_nhan ? 1 : 0,
        p.tao_su_bill ? 1 : 0,
        p.dien_thong_tin_hoan_tien ? 1 : 0,
        p.xoa_bill ? 1 : 0,
        p.quan_ly_ca ? 1 : 0,
        p.quan_ly_khach_hang ? 1 : 0,
        p.quan_ly_kho ? 1 : 0,
        p.quan_ly_dich_vu ? 1 : 0,
        p.quan_ly_nhan_vien ? 1 : 0,
        p.quan_ly_tai_khoan ? 1 : 0,
        p.xem_log_he_thong ? 1 : 0,
        isOwnerRole ? 1 : (p.quan_ly_chi_tieu_chu ? 1 : 0)
      )
    }

    await stmt.finalize()

    const res = NextResponse.json({ success: true })
    try {
      const allRows = await db.all<any[]>('SELECT * FROM permissions')
      const updatedMap: Record<string, any> = {}
      for (const r of allRows) {
        if (!r.vai_tro) continue
        updatedMap[r.vai_tro] = {
          vai_tro: r.vai_tro,
          ten_vai_tro: r.ten_vai_tro,
          xem_bao_cao_tong: Boolean(r.xem_bao_cao_tong),
          xem_doanh_so_ca_nhan: Boolean(r.xem_doanh_so_ca_nhan),
          tao_su_bill: Boolean(r.tao_su_bill),
          dien_thong_tin_hoan_tien: Boolean(r.dien_thong_tin_hoan_tien),
          xoa_bill: Boolean(r.xoa_bill),
          quan_ly_ca: Boolean(r.quan_ly_ca),
          quan_ly_khach_hang: Boolean(r.quan_ly_khach_hang),
          quan_ly_kho: Boolean(r.quan_ly_kho),
          quan_ly_dich_vu: Boolean(r.quan_ly_dich_vu),
          quan_ly_nhan_vien: Boolean(r.quan_ly_nhan_vien),
          quan_ly_tai_khoan: Boolean(r.quan_ly_tai_khoan),
          xem_log_he_thong: Boolean(r.xem_log_he_thong),
          quan_ly_chi_tieu_chu: r.vai_tro === 'chu_tiem' ? true : Boolean(r.quan_ly_chi_tieu_chu),
        }
      }
      res.cookies.set('ths_permissions', encodeURIComponent(JSON.stringify(updatedMap)), {
        path: '/',
        maxAge: 86400,
        sameSite: 'lax',
      })
    } catch {}
    return res
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu thông tin ma trận phân quyền' }, { status: 400 })
  }
})



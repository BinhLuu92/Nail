import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { TaiKhoan } from '@/lib/bill-store'

export const POST = withLogging('/api/auth/login', 'USER_LOGIN', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const rawUsername = String(body.username || '').trim()
    const password = String(body.password || '').trim()

    if (!rawUsername) {
      return NextResponse.json({ error: 'Vui lòng nhập tên đăng nhập!' }, { status: 400 })
    }

    if (!password) {
      return NextResponse.json({ error: 'Vui lòng nhập mật khẩu!' }, { status: 400 })
    }

    const cleanUser = rawUsername.toLowerCase()
    const db = await getDb()

    // 1. Tìm chính xác theo tên đăng nhập hoặc ID
    let userRow = await db.get<any>(
      'SELECT * FROM accounts WHERE LOWER(ten_dang_nhap) = ? OR id = ? LIMIT 1',
      [cleanUser, rawUsername]
    )

    // 2. Hỗ trợ alias thông minh nếu người dùng gõ biến thể phổ biến (như ad123 -> admin123)
    if (!userRow) {
      if (cleanUser === 'ad123') {
        userRow = await db.get<any>(
          'SELECT * FROM accounts WHERE LOWER(ten_dang_nhap) = ? LIMIT 1',
          ['admin123']
        )
      } else if (cleanUser === 'admin123') {
        userRow = await db.get<any>(
          'SELECT * FROM accounts WHERE LOWER(ten_dang_nhap) = ? LIMIT 1',
          ['ad123']
        )
      } else if (cleanUser === 'chu_tiem') {
        userRow = await db.get<any>(
          'SELECT * FROM accounts WHERE vai_tro = ? AND is_active = 1 ORDER BY rowid ASC LIMIT 1',
          ['chu_tiem']
        )
      } else if (cleanUser === 'le_tan') {
        userRow = await db.get<any>(
          'SELECT * FROM accounts WHERE vai_tro = ? AND is_active = 1 ORDER BY rowid ASC LIMIT 1',
          ['le_tan']
        )
      } else if (cleanUser === 'ky_thuat_vien') {
        userRow = await db.get<any>(
          'SELECT * FROM accounts WHERE vai_tro = ? AND is_active = 1 ORDER BY rowid ASC LIMIT 1',
          ['ky_thuat_vien']
        )
      }
    }

    if (!userRow) {
      return NextResponse.json({ error: 'Tên đăng nhập không tồn tại trên hệ thống!' }, { status: 401 })
    }

    // 3. Kiểm tra trạng thái khóa tài khoản
    const isActive = userRow.is_active !== undefined ? Boolean(userRow.is_active) : true
    if (!isActive) {
      return NextResponse.json({ error: 'Tài khoản này đang bị khóa. Vui lòng liên hệ Chủ tiệm!' }, { status: 403 })
    }

    // 4. Kiểm tra mật khẩu
    const dbPassword = userRow.mat_khau ? String(userRow.mat_khau).trim() : '123456'
    const isPasswordValid =
      dbPassword === password ||
      (dbPassword === '123456' && password === '123456') ||
      (!userRow.mat_khau && password === '123456')

    if (!isPasswordValid) {
      return NextResponse.json({ error: 'Mật khẩu không chính xác. Vui lòng kiểm tra lại!' }, { status: 401 })
    }

    // 5. Chuẩn hóa user object trả về
    const sanitizedUser: TaiKhoan = {
      id: userRow.id,
      ten_dang_nhap: userRow.ten_dang_nhap,
      mat_khau: '', // Không lộ mật khẩu ra ngoài
      ho_ten: userRow.ho_ten || 'Người dùng',
      vai_tro: userRow.vai_tro as any,
      nhan_vien_id: userRow.nhan_vien_id || null,
      is_active: true,
    }

    const response = NextResponse.json({ success: true, user: sanitizedUser })

    // 6. Set HTTP Cookie an toàn & bền vững
    try {
      response.cookies.set('ths_current_user', encodeURIComponent(JSON.stringify(sanitizedUser)), {
        path: '/',
        maxAge: 86400,
        sameSite: 'lax',
      })
    } catch (cookieErr) {
      console.warn('Failed to set ths_current_user cookie in response:', cookieErr)
    }

    return response
  } catch (err: any) {
    console.error('Lỗi API login:', err)
    return NextResponse.json({ error: err.message || 'Lỗi xử lý đăng nhập hệ thống' }, { status: 500 })
  }
})


import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { initialMockAccounts, TaiKhoan } from '@/lib/bill-store'

let serverAccountsCache: TaiKhoan[] = [...initialMockAccounts]

export const GET = withLogging('/api/accounts', 'GET_ACCOUNTS', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM accounts ORDER BY rowid ASC')
    if (Array.isArray(rows) && rows.length > 0) {
      const mapped: TaiKhoan[] = rows.map((r) => ({
        id: r.id,
        ten_dang_nhap: r.ten_dang_nhap,
        mat_khau: r.mat_khau || '123456',
        ho_ten: r.ho_ten || 'Người dùng',
        vai_tro: r.vai_tro as 'chu_tiem' | 'le_tan' | 'ky_thuat_vien',
        nhan_vien_id: r.nhan_vien_id || null,
        is_active: Boolean(r.is_active),
      }))
      serverAccountsCache = mapped
    }
  } catch (err) {
    console.warn('Fallback to server memory cache for accounts:', err)
  }

  return NextResponse.json(serverAccountsCache)
})

export const POST = withLogging('/api/accounts', 'UPDATE_ACCOUNTS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const inputAccounts: TaiKhoan[] = Array.isArray(body) ? body : [body]

    serverAccountsCache = inputAccounts

    try {
      const db = await getDb()
      
      // If array of accounts was passed, remove accounts that are no longer present
      if (Array.isArray(body) && inputAccounts.length > 0) {
        const keepIds = inputAccounts.map(a => a.id).filter(Boolean)
        if (keepIds.length > 0) {
          const placeholders = keepIds.map(() => '?').join(',')
          await db.run(`DELETE FROM accounts WHERE id NOT IN (${placeholders})`, keepIds)
        }
      }

      for (const acc of inputAccounts) {
        // Check if an existing row matches username or ID
        const existing = await db.get<any>('SELECT id FROM accounts WHERE ten_dang_nhap = ? OR id = ?', [acc.ten_dang_nhap, acc.id || ''])
        const id = acc.id || existing?.id || `acc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`

        await db.run(`
          INSERT INTO accounts (
            id, ten_dang_nhap, mat_khau, ho_ten, vai_tro, nhan_vien_id, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            ten_dang_nhap = excluded.ten_dang_nhap,
            mat_khau = excluded.mat_khau,
            ho_ten = excluded.ho_ten,
            vai_tro = excluded.vai_tro,
            nhan_vien_id = excluded.nhan_vien_id,
            is_active = excluded.is_active
        `, [
          id,
          acc.ten_dang_nhap,
          acc.mat_khau || '123456',
          acc.ho_ten || 'Người dùng',
          acc.vai_tro,
          acc.nhan_vien_id || null,
          acc.is_active !== undefined ? (acc.is_active ? 1 : 0) : 1
        ])
      }
    } catch (dbErr) {
      console.warn('Failed to persist accounts to SQLite DB:', dbErr)
    }

    return NextResponse.json({ success: true, data: serverAccountsCache })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu thông tin tài khoản' }, { status: 400 })
  }
})


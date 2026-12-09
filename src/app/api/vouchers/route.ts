import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { initialMockVouchers, Voucher } from '@/lib/bill-store'

let serverVouchersCache: Voucher[] = [...initialMockVouchers]

export const GET = withLogging('/api/vouchers', 'GET_VOUCHERS', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM vouchers ORDER BY rowid DESC')
    if (Array.isArray(rows) && rows.length > 0) {
      const mapped: Voucher[] = rows.map((r) => ({
        ma: r.ma,
        gia_tri: Number(r.gia_tri || 0),
        ngay_phat_hanh: r.ngay_phat_hanh || new Date().toISOString(),
        ngay_su_dung: r.ngay_su_dung || null,
        bill_id: r.bill_id || null,
      }))
      serverVouchersCache = mapped
    }
  } catch (err) {
    console.warn('Fallback to server memory cache for vouchers:', err)
  }

  return NextResponse.json(serverVouchersCache)
})

export const POST = withLogging('/api/vouchers', 'UPDATE_VOUCHERS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const isArrayInput = Array.isArray(body)
    const inputVouchers: Voucher[] = isArrayInput ? body : [body]

    if (isArrayInput) {
      serverVouchersCache = [...inputVouchers]
    } else {
      for (const v of inputVouchers) {
        const idx = serverVouchersCache.findIndex((x) => x.ma === v.ma)
        if (idx >= 0) {
          serverVouchersCache[idx] = { ...serverVouchersCache[idx], ...v }
        } else {
          serverVouchersCache.unshift(v)
        }
      }
    }

    try {
      const db = await getDb()
      if (isArrayInput) {
        await db.run('DELETE FROM vouchers')
      }

      const stmt = await db.prepare(`
        INSERT INTO vouchers (
          ma, gia_tri, ngay_phat_hanh, ngay_su_dung, bill_id
        ) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(ma) DO UPDATE SET
          gia_tri = excluded.gia_tri,
          ngay_su_dung = excluded.ngay_su_dung,
          bill_id = excluded.bill_id
      `)

      for (const v of inputVouchers) {
        await stmt.run(
          v.ma,
          v.gia_tri || 0,
          v.ngay_phat_hanh || new Date().toISOString(),
          v.ngay_su_dung || null,
          v.bill_id || null
        )
      }
      await stmt.finalize()
    } catch (dbErr) {
      console.warn('Failed to persist vouchers to SQLite DB:', dbErr)
    }

    return NextResponse.json({ success: true, data: serverVouchersCache })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu thông tin voucher' }, { status: 400 })
  }
})


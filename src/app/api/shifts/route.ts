import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function GET() {
  try {
    const db = await getDb()
    const shifts = await db.all('SELECT * FROM shifts')
    const vouchers = await db.all('SELECT * FROM cash_vouchers')
    return NextResponse.json({ shifts, vouchers })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb()
    const { shifts, vouchers } = await request.json()

    if (Array.isArray(shifts)) {
      await db.run('DELETE FROM shifts')
      const shiftStmt = await db.prepare(`
        INSERT INTO shifts (id, ten_ca, mo_luc, mo_by, ton_dau, thu_tien_mat, chi_tien_mat, ton_thuc_te, ly_do_chenh_lech, status, closed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const s of shifts) {
        await shiftStmt.run(
          s.id,
          s.ten_ca || 'Ca mặc định',
          s.mo_luc || '',
          s.mo_by || '',
          s.ton_dau || 0,
          s.thu_tien_mat || 0,
          s.chi_tien_mat || 0,
          s.ton_thuc_te || 0,
          s.ly_do_chenh_lech || '',
          s.status || 'open',
          s.closed_at || null
        )
      }
      await shiftStmt.finalize()
    }

    if (Array.isArray(vouchers)) {
      await db.run('DELETE FROM cash_vouchers')
      const vStmt = await db.prepare(`
        INSERT INTO cash_vouchers (id, shift_id, item, amount, nv, type, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      for (const v of vouchers) {
        await vStmt.run(
          v.id,
          v.shift_id || null,
          v.item,
          v.amount,
          v.nv,
          v.type || 'chi',
          v.created_at || new Date().toISOString()
        )
      }
      await vStmt.finalize()
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

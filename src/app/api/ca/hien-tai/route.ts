import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { dungSoQuyCa, getSuggestTonDau } from '@/lib/so-quy'
import { NextResponse } from 'next/server'

export const GET = withLogging('/api/ca/hien-tai', 'GET_CURRENT_SHIFT', async () => {
  const db = await getDb()
  const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' ORDER BY mo_ca_luc DESC LIMIT 1')

  const tonDauGoiY = await getSuggestTonDau(db)

  if (!openCa) {
    return NextResponse.json({
      ca: null,
      ton_dau_goi_y: tonDauGoiY,
    })
  }

  const soQuy = await dungSoQuyCa(db, openCa.id)
  return NextResponse.json({
    ca: soQuy.ca,
    so_quy: soQuy,
    ton_dau_goi_y: tonDauGoiY,
  })
})

export const PATCH = withLogging('/api/ca/hien-tai', 'UPDATE_CURRENT_SHIFT_TON_DAU', async (requestId, request: Request) => {
  const body = await request.json().catch(() => ({}))
  const tonDau = Number(body.ton_dau)

  if (isNaN(tonDau) || tonDau < 0) {
    return NextResponse.json({ error: 'Số tiền tồn đầu không hợp lệ' }, { status: 400 })
  }

  const db = await getDb()
  const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' ORDER BY mo_ca_luc DESC LIMIT 1')
  if (!openCa) {
    return NextResponse.json({ error: 'Hiện không có ca làm việc nào đang mở' }, { status: 404 })
  }

  await db.run('UPDATE ca_lam_viec SET ton_dau = ? WHERE id = ?', [Math.round(tonDau), openCa.id])

  const soQuy = await dungSoQuyCa(db, openCa.id)
  await db.run('UPDATE ca_lam_viec SET ton_ly_thuyet = ? WHERE id = ?', [soQuy.ton_ly_thuyet, openCa.id])

  return NextResponse.json({
    success: true,
    ca: soQuy.ca,
    so_quy: soQuy,
  })
})

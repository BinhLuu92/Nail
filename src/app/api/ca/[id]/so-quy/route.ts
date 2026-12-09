import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { dungSoQuyCa } from '@/lib/so-quy'
import { NextResponse } from 'next/server'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const GET = withLogging('/api/ca/[id]/so-quy', 'GET_SHIFT_CASHBOOK', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID ca không hợp lệ' }, { status: 400 })
  }

  const db = await getDb()
  try {
    const soQuy = await dungSoQuyCa(db, id)
    return NextResponse.json(soQuy)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Không thể tải sổ quỹ ca' }, { status: 404 })
  }
})

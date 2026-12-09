import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

export interface BatchBillImageItem {
  id: string
  public_url: string
  thu_tu: number
}

const MAX_IMAGES_PER_BILL = 5
// SQLite giới hạn số tham số "?" trong 1 câu lệnh
const CHUNK_SIZE = 500

const querySchema = z.object({
  bill_ids: z.string().max(100_000).default(''),
})

export const GET = withLogging('/api/bills/images/batch', 'GET_BATCH_BILL_IMAGES', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Tham số không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const billIds = parsed.data.bill_ids
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)

  const result: Record<string, BatchBillImageItem[]> = {}
  if (billIds.length === 0) {
    return NextResponse.json(result)
  }
  for (const id of billIds) {
    result[id] = []
  }

  const db = await getDb()
  for (let i = 0; i < billIds.length; i += CHUNK_SIZE) {
    const chunk = billIds.slice(i, i + CHUNK_SIZE)
    const rows = await db.all<{ id: string; bill_id: string; storage_path: string; thu_tu: number }[]>(
      `SELECT id, bill_id, storage_path, thu_tu FROM bill_hinh_anh
       WHERE bill_id IN (${chunk.map(() => '?').join(',')})
       ORDER BY thu_tu ASC, created_at ASC`,
      chunk
    )
    for (const img of rows) {
      const list = result[img.bill_id] || (result[img.bill_id] = [])
      if (list.length >= MAX_IMAGES_PER_BILL) continue
      list.push({ id: img.id, public_url: img.storage_path, thu_tu: Number(img.thu_tu || 0) })
    }
  }

  return NextResponse.json(result)
})

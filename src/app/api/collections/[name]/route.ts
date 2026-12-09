import { NextResponse } from 'next/server'
import { z } from 'zod'
import { withLogging } from '@/lib/logger'
import { isCollectionName, listCollection, upsertCollection } from '@/lib/sqlite-collections'

interface RouteContext {
  params: Promise<{ name: string }>
}

export const GET = withLogging('/api/collections/[name]', 'GET_COLLECTION', async (requestId, request: Request, context: RouteContext) => {
  const { name } = await context.params
  if (!isCollectionName(name)) {
    return NextResponse.json({ error: `Không có phân hệ "${name}"` }, { status: 404 })
  }
  return NextResponse.json(await listCollection(name))
})

export const POST = withLogging('/api/collections/[name]', 'UPSERT_COLLECTION', async (requestId, request: Request, context: RouteContext) => {
  const { name } = await context.params
  if (!isCollectionName(name)) {
    return NextResponse.json({ error: `Không có phân hệ "${name}"` }, { status: 404 })
  }

  try {
    const saved = await upsertCollection(name, await request.json())
    return NextResponse.json({ success: true, saved })
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: err.issues }, { status: 400 })
    }
    throw err
  }
})

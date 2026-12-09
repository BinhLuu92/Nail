import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { DEFAULT_STORE_PROFILE, StoreProfile } from '@/lib/store-config'

// Server memory fallback cache
let serverStoreProfileCache: StoreProfile = { ...DEFAULT_STORE_PROFILE }

export const GET = withLogging('/api/store-profile', 'GET_STORE_PROFILE', async () => {
  try {
    const db = await getDb()
    const row = await db.get<{ gia_tri: string }>('SELECT gia_tri FROM cau_hinh WHERE khoa = ?', ['store_profile'])

    if (row && row.gia_tri) {
      const parsed = typeof row.gia_tri === 'string' ? JSON.parse(row.gia_tri) : row.gia_tri
      if (parsed && typeof parsed === 'object') {
        serverStoreProfileCache = { ...DEFAULT_STORE_PROFILE, ...parsed }
      }
    }
  } catch (err) {
    console.warn('Fallback to server memory cache for store profile:', err)
  }

  return NextResponse.json(serverStoreProfileCache)
})

export const POST = withLogging('/api/store-profile', 'UPDATE_STORE_PROFILE', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const updated: StoreProfile = { ...serverStoreProfileCache, ...body }
    serverStoreProfileCache = updated

    try {
      const db = await getDb()
      await db.run(
        `INSERT INTO cau_hinh (khoa, gia_tri, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(khoa) DO UPDATE SET gia_tri = excluded.gia_tri, updated_at = excluded.updated_at`,
        ['store_profile', JSON.stringify(updated), new Date().toISOString()]
      )
    } catch (err) {
      console.warn('Failed to upsert store profile to SQLite DB:', err)
    }

    return NextResponse.json(updated)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu cấu hình cửa hàng' }, { status: 400 })
  }
})

import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function GET() {
  try {
    const db = await getDb()
    const rows = await db.all('SELECT * FROM hang_khach_hang ORDER BY nguong_doanh_so ASC')
    return NextResponse.json(rows || [])
  } catch (error) {
    console.error('Error fetching customer tiers from SQLite:', error)
    return NextResponse.json({ error: 'Failed to fetch customer tiers' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body || !body.ten) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }

    const db = await getDb()
    const id = body.id || `tier-${Date.now()}`
    const ten = body.ten
    const nguong_doanh_so = body.nguong_doanh_so || 0
    const loai_uu_dai = body.loai_uu_dai || 'giam_phantram'
    const gia_tri_uu_dai = body.gia_tri_uu_dai || 0
    const ai_chiu_uu_dai = body.ai_chiu_uu_dai || 'tiem'
    const created_at = new Date().toISOString()

    await db.run(
      `INSERT INTO hang_khach_hang (id, ten, nguong_doanh_so, loai_uu_dai, gia_tri_uu_dai, ai_chiu_uu_dai, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         ten = excluded.ten,
         nguong_doanh_so = excluded.nguong_doanh_so,
         loai_uu_dai = excluded.loai_uu_dai,
         gia_tri_uu_dai = excluded.gia_tri_uu_dai,
         ai_chiu_uu_dai = excluded.ai_chiu_uu_dai`,
      [id, ten, nguong_doanh_so, loai_uu_dai, gia_tri_uu_dai, ai_chiu_uu_dai, created_at]
    )

    return NextResponse.json({ success: true, id })
  } catch (error) {
    console.error('Error saving customer tier to SQLite:', error)
    return NextResponse.json({ error: 'Failed to save customer tier' }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Missing tier id' }, { status: 400 })
    }

    const db = await getDb()
    await db.run('DELETE FROM hang_khach_hang WHERE id = ?', [id])
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting customer tier from SQLite:', error)
    return NextResponse.json({ error: 'Failed to delete customer tier' }, { status: 500 })
  }
}

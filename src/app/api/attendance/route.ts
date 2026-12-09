import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function GET() {
  try {
    const db = await getDb()
    const records = await db.all('SELECT * FROM attendance')
    const parsed = records.map((r: any) => ({
      ...r,
      checklist: r.checklist_json ? JSON.parse(r.checklist_json) : [],
    }))
    return NextResponse.json(parsed)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb()
    const records = await request.json()

    if (Array.isArray(records)) {
      await db.run('DELETE FROM attendance')
      const stmt = await db.prepare(`
        INSERT INTO attendance (id, nhan_vien_id, ngay, check_in, check_out, checklist_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      for (const r of records) {
        await stmt.run(
          r.id,
          r.nhan_vien_id,
          r.ngay,
          r.check_in || null,
          r.check_out || null,
          r.checklist ? JSON.stringify(r.checklist) : JSON.stringify([])
        )
      }
      await stmt.finalize()
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

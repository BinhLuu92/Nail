import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function GET() {
  try {
    const db = await getDb()
    const bookings = await db.all('SELECT * FROM bookings')
    const parsed = bookings.map((b: any) => ({
      ...b,
      current_customer: b.current_customer_json ? JSON.parse(b.current_customer_json) : undefined,
      upcoming_booking: b.upcoming_booking_json ? JSON.parse(b.upcoming_booking_json) : undefined,
    }))
    return NextResponse.json(parsed)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb()
    const bookings = await request.json()

    if (Array.isArray(bookings)) {
      await db.run('DELETE FROM bookings')
      const stmt = await db.prepare(`
        INSERT INTO bookings (id, staff_name, staff_role, avatar_color, station_name, status, current_customer_json, upcoming_booking_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const b of bookings) {
        await stmt.run(
          b.id,
          b.staff_name,
          b.staff_role,
          b.avatar_color,
          b.station_name,
          b.status,
          b.current_customer ? JSON.stringify(b.current_customer) : null,
          b.upcoming_booking ? JSON.stringify(b.upcoming_booking) : null
        )
      }
      await stmt.finalize()
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

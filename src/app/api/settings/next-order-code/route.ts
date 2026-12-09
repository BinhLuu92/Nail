import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { DEFAULT_ORDER_SETTINGS, OrderSettings, formatOrderCode, formatDatePart } from '@/lib/order-settings'

const SETTINGS_KEY = 'cai_dat_don_hang'

export const GET = withLogging('/api/settings/next-order-code', 'GET_NEXT_ORDER_CODE', async () => {
  const db = await getDb()
  const row = await db.get<{ gia_tri: string }>(
    'SELECT gia_tri FROM cau_hinh WHERE khoa = ?',
    [SETTINGS_KEY]
  )

  let settings: OrderSettings = { ...DEFAULT_ORDER_SETTINGS }
  if (row?.gia_tri) {
    try {
      settings = { ...DEFAULT_ORDER_SETTINGS, ...JSON.parse(row.gia_tri) }
    } catch {}
  }

  const now = new Date()
  const dateStr = formatDatePart(now, settings.dinh_dang_ngay)
  const sep = settings.ky_tu_noi ?? '-'
  const pre = (settings.tien_to || 'HD').trim()

  // Xác định pattern tìm kiếm các mã bill đã tồn tại trong ngày hoặc tiền tố
  let searchPattern = ''
  if (dateStr) {
    searchPattern = `${pre}${sep}${dateStr}${sep}%`
  } else {
    searchPattern = `${pre}${sep}%`
  }

  // Lấy các bill khớp pattern
  const existingBills = await db.all<{ id: string }[]>(
    'SELECT id FROM bills WHERE id LIKE ? ORDER BY id DESC LIMIT 100',
    [searchPattern]
  )

  let maxSeq = 0
  for (const b of existingBills) {
    // Trích xuất số đuôi cuối cùng
    const match = b.id.match(/(\d+)$/)
    if (match) {
      const num = parseInt(match[1], 10)
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num
      }
    }
  }

  // Nếu chưa có bill nào khớp mẫu hôm nay: bắt đầu từ settings.bat_dau_tu (mặc định 1)
  const startNum = settings.bat_dau_tu || 1
  const nextSeq = maxSeq >= startNum ? maxSeq + 1 : startNum
  const nextCode = formatOrderCode(settings, now, nextSeq)

  return NextResponse.json({
    nextCode,
    sequence: nextSeq,
    settings,
    today: now.toISOString(),
  })
})

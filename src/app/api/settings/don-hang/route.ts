import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { DEFAULT_ORDER_SETTINGS, OrderSettings, generateSampleCodes } from '@/lib/order-settings'

const SETTINGS_KEY = 'cai_dat_don_hang'

const orderSettingsSchema = z.object({
  mau_dinh_dang: z.string().min(1, 'Mẫu định dạng không được để trống'),
  tien_to: z.string().default('HD'),
  dinh_dang_ngay: z.enum(['ddmmyy', 'ddmmyyyy', 'yymmdd', 'yyyymmdd', 'none']).default('ddmmyy'),
  ky_tu_noi: z.string().default('-'),
  do_dai_stt: z.number().int().min(2).max(8).default(3),
  bat_dau_tu: z.number().int().min(1).default(1),
  reset_theo_ngay: z.boolean().default(true),
  ap_dung_tu: z.string().optional(),
  nguoi_thiet_lap: z.string().optional(),
  ghi_chu: z.string().optional(),
})

export const GET = withLogging('/api/settings/don-hang', 'GET_ORDER_SETTINGS', async () => {
  const db = await getDb()
  const row = await db.get<{ gia_tri: string; updated_at: string }>(
    'SELECT gia_tri, updated_at FROM cau_hinh WHERE khoa = ?',
    [SETTINGS_KEY]
  )

  let settings: OrderSettings = { ...DEFAULT_ORDER_SETTINGS }
  if (row?.gia_tri) {
    try {
      const parsed = JSON.parse(row.gia_tri)
      settings = { ...DEFAULT_ORDER_SETTINGS, ...parsed }
    } catch {
      settings = { ...DEFAULT_ORDER_SETTINGS }
    }
  }

  const samples = generateSampleCodes(settings, 3)

  return NextResponse.json({
    settings,
    samples,
    updated_at: row?.updated_at || settings.ap_dung_tu,
  })
})

export const POST = withLogging('/api/settings/don-hang', 'UPDATE_ORDER_SETTINGS', async (requestId, request: Request) => {
  const body: unknown = await request.json()
  const parseResult = orderSettingsSchema.safeParse(body)
  if (!parseResult.success) {
    return NextResponse.json(
      { error: 'Dữ liệu cấu hình không hợp lệ', issues: parseResult.error.issues },
      { status: 400 }
    )
  }

  const nowIso = new Date().toISOString()
  const payload: OrderSettings = {
    ...parseResult.data,
    // Khi người dùng bấm Đồng ý, ghi nhận mốc thời gian áp dụng tức thì
    ap_dung_tu: nowIso,
  }

  const db = await getDb()
  await db.run(
    `INSERT INTO cau_hinh (khoa, gia_tri, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(khoa) DO UPDATE SET
       gia_tri = excluded.gia_tri,
       updated_at = excluded.updated_at`,
    [SETTINGS_KEY, JSON.stringify(payload), nowIso]
  )

  const samples = generateSampleCodes(payload, 3)

  return NextResponse.json({
    success: true,
    message: 'Đã cập nhật và áp dụng mẫu đánh số đơn hàng mới thành công',
    settings: payload,
    samples,
    updated_at: nowIso,
  })
})

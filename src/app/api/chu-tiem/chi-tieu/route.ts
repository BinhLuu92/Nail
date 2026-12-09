import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { ghiPhieuKho, dongBoTonKho, dongBoTonKhoBienThe } from '@/lib/kho'
import { NextResponse } from 'next/server'
import { z } from 'zod'

function getCurrentUserFromCookie(request: Request): { id: string; name: string; role: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-owner', name: 'Chủ tiệm', role: 'chu_tiem' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      id: parsed.id || 'acc-owner',
      name: parsed.ho_ten || 'Chủ tiệm',
      role: parsed.vai_tro || 'chu_tiem',
    }
  } catch {
    return { id: 'acc-owner', name: 'Chủ tiệm', role: 'chu_tiem' }
  }
}

export const GET = withLogging('/api/chu-tiem/chi-tieu', 'GET_OWNER_EXPENSES', async () => {
  const db = await getDb()

  const rows = await db.all<any[]>(
    'SELECT * FROM chi_tieu_chu_tiem ORDER BY created_at DESC'
  )

  let tongTienChiPhi = 0
  let tongTienMuaVatTu = 0
  let tongTienCapQuy = 0

  const items = rows.map((r) => {
    let itemsParsed = []
    if (r.items_json) {
      try {
        itemsParsed = JSON.parse(r.items_json)
      } catch {}
    }

    if (r.loai === 'chi_phi') {
      tongTienChiPhi += Number(r.so_tien || 0)
    } else if (r.loai === 'mua_vat_tu') {
      tongTienMuaVatTu += Number(r.so_tien || 0)
    } else if (r.loai === 'cap_quy_tiem') {
      tongTienCapQuy += Number(r.so_tien || 0)
    }

    return {
      ...r,
      items: itemsParsed,
    }
  })

  return NextResponse.json({
    success: true,
    data: items,
    stats: {
      tong_tien_chi_phi: tongTienChiPhi,
      tong_tien_mua_vat_tu: tongTienMuaVatTu,
      tong_tien_cap_quy: tongTienCapQuy,
      tong_tien_da_chi: tongTienChiPhi + tongTienMuaVatTu + tongTienCapQuy,
    },
  })
})

const chiPhiSchema = z.object({
  action: z.literal('chi_phi'),
  so_tien: z.number().int().positive('Số tiền phải lớn hơn 0'),
  danh_muc_ten: z.string().min(1, 'Vui lòng chọn hoặc nhập danh mục chi phí'),
  ghi_chu: z.string().min(1, 'Vui lòng nhập lý do / diễn giải chi phí'),
  hinh_thuc_thanh_toan: z.string().optional().default('chuyen_khoan'),
  nguoi_nhan: z.string().optional(),
})

const muaVatTuSchema = z.object({
  action: z.literal('mua_vat_tu'),
  so_tien: z.number().int().positive('Số tiền phải lớn hơn 0'),
  ghi_chu: z.string().optional(),
  items: z.array(
    z.object({
      vat_tu_id: z.string().min(1),
      ten_vat_tu: z.string().min(1),
      so_luong: z.number().int().positive(),
      don_gia: z.number().int().nonnegative(),
      thanh_tien: z.number().int().nonnegative(),
      vat_tu_bien_the_id: z.string().optional(),
      don_vi_tinh: z.string().optional(),
      sku: z.string().optional(),
    })
  ).min(1, 'Danh sách vật tư mua phải có ít nhất 1 mặt hàng'),
})

const capQuySchema = z.object({
  action: z.literal('cap_quy_tiem'),
  so_tien: z.number().int().positive('Số tiền cấp quỹ phải lớn hơn 0'),
  ghi_chu: z.string().optional(),
  ca_id: z.string().optional(),
  nhan_vien_nhan: z.string().optional(),
  nhan_vien_nhan_id: z.string().optional(),
})

export const POST = withLogging('/api/chu-tiem/chi-tieu', 'POST_OWNER_EXPENSE', async (requestId, request: Request) => {
  const user = getCurrentUserFromCookie(request)
  const body = await request.json()

  const action = body?.action

  // 1. CHỦ TIỆM NHẬP CHI PHÍ HOẠT ĐỘNG (KHÔNG NHẬP KHO, KHÔNG TRỪ KÉT CA)
  if (action === 'chi_phi') {
    const parsed = chiPhiSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dữ liệu chi phí không hợp lệ', issues: parsed.error.issues }, { status: 400 })
    }

    const { so_tien, danh_muc_ten, ghi_chu, hinh_thuc_thanh_toan, nguoi_nhan } = parsed.data
    const nowIso = new Date().toISOString()
    const expenseId = `ct-cp-${Date.now()}`

    const db = await getDb()
    await db.run(
      `INSERT INTO chi_tieu_chu_tiem (
        id, loai, so_tien, ghi_chu, danh_muc_ten, hinh_thuc_thanh_toan, nguoi_nhan, nguoi_chi, nguoi_chi_id, created_at
      ) VALUES (?, 'chi_phi', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expenseId,
        so_tien,
        ghi_chu,
        danh_muc_ten,
        hinh_thuc_thanh_toan || 'chuyen_khoan',
        nguoi_nhan || null,
        user.name,
        user.id,
        nowIso,
      ]
    )

    return NextResponse.json({
      success: true,
      message: `Đã ghi nhận chi phí ${so_tien.toLocaleString()}đ (${danh_muc_ten}) thành công!`,
      id: expenseId,
    })
  }

  // 2. CHỦ TIỆM TỰ BỎ TIỀN MUA VẬT TƯ CHO TIỆM (TỰ ĐỘNG TĂNG TỒN KHO)
  if (action === 'mua_vat_tu') {
    const parsed = muaVatTuSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dữ liệu mua vật tư không hợp lệ', issues: parsed.error.issues }, { status: 400 })
    }

    const { so_tien, ghi_chu, items } = parsed.data
    const nowIso = new Date().toISOString()
    const expenseId = `ct-mvt-${Date.now()}`

    await withTransaction(async (db) => {
      // 2.1 Ghi nhận chi tiêu riêng của Chủ tiệm
      await db.run(
        `INSERT INTO chi_tieu_chu_tiem (
          id, loai, so_tien, ghi_chu, danh_muc_ten, nguoi_chi, nguoi_chi_id, items_json, created_at
        ) VALUES (?, 'mua_vat_tu', ?, ?, 'Mua vật tư salon', ?, ?, ?, ?)`,
        [expenseId, so_tien, ghi_chu || 'Chủ tiệm mua sắm vật tư', user.name, user.id, JSON.stringify(items), nowIso]
      )

      // 2.2 Nhập kho từng vật tư (Kho tăng, Két tiền thu ngân KHÔNG ĐỔI)
      for (const item of items) {
        await ghiPhieuKho(db, {
          vat_tu_id: item.vat_tu_id,
          ten_vat_tu: item.ten_vat_tu,
          loai: 'nhap',
          so_luong: item.so_luong,
          nhan_vien_id: user.id || null,
          ly_do: `Chủ tiệm mua hàng (${ghi_chu || 'Tiền riêng chủ tiệm'})`,
          bien_the_id: item.vat_tu_bien_the_id || null,
          don_gia: item.don_gia,
          ma_phieu: expenseId,
        })

        if (item.vat_tu_bien_the_id) {
          await dongBoTonKhoBienThe(db, item.vat_tu_bien_the_id)
        } else {
          await dongBoTonKho(db, item.vat_tu_id)
        }
      }
    })

    return NextResponse.json({
      success: true,
      message: `Đã nhập kho ${items.length} vật tư từ nguồn tiền riêng của Chủ tiệm thành công!`,
      id: expenseId,
    })
  }

  // 3. CHỦ TIỆM CẤP TIỀN QUỸ CHO TIỆM (KÉT THU NGÂN ĐƯỢC CỘNG TIỀN)
  if (action === 'cap_quy_tiem') {
    const parsed = capQuySchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dữ liệu cấp quỹ không hợp lệ', issues: parsed.error.issues }, { status: 400 })
    }

    const { so_tien, ghi_chu, ca_id, nhan_vien_nhan, nhan_vien_nhan_id } = parsed.data
    const nowIso = new Date().toISOString()
    const expenseId = `ct-cq-${Date.now()}`

    await withTransaction(async (db) => {
      // 3.1 Tìm ca làm việc đang mở (nếu không truyền ca_id)
      let targetCaId = ca_id
      let targetStaffName = nhan_vien_nhan
      let targetStaffId = nhan_vien_nhan_id

      const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' LIMIT 1')
      if (openCa) {
        targetCaId = targetCaId || openCa.id
        targetStaffName = targetStaffName || openCa.nhan_vien_mo_ca
        targetStaffId = targetStaffId || openCa.nhan_vien_mo_ca_id
      }

      // 3.2 Ghi vào sổ chi tiêu của Chủ tiệm
      await db.run(
        `INSERT INTO chi_tieu_chu_tiem (
          id, loai, so_tien, ghi_chu, danh_muc_ten, ca_id, nhan_vien_nhan, nhan_vien_nhan_id, nguoi_chi, nguoi_chi_id, created_at
        ) VALUES (?, 'cap_quy_tiem', ?, ?, 'Cấp quỹ két salon', ?, ?, ?, ?, ?, ?)`,
        [
          expenseId,
          so_tien,
          ghi_chu || 'Chủ tiệm cấp quỹ tiền mặt cho tiệm',
          targetCaId || null,
          targetStaffName || 'Thu ngân',
          targetStaffId || null,
          user.name,
          user.id,
          nowIso,
        ]
      )

      // 3.3 Tự động sinh Phiếu Thu trong Sổ quỹ của ca hiện tại -> Két thu ngân được cộng tiền!
      if (targetCaId) {
        const phieuThuId = `pt-chu-${Date.now()}`
        await db.run(
          `INSERT INTO phieu_thu_chi (
            id, ca_id, loai, danh_muc_id, so_tien, ly_do, nguoi_tao, nguoi_tao_id, created_at
          ) VALUES (?, ?, 'thu', 'dm-thu-1', ?, ?, ?, ?, ?)`,
          [
            phieuThuId,
            targetCaId,
            so_tien,
            `Chủ tiệm cấp quỹ cho tiệm: ${ghi_chu || 'Bổ sung vốn / tiền lẻ'}`,
            user.name,
            user.id,
            nowIso,
          ]
        )
      }
    })

    return NextResponse.json({
      success: true,
      message: `Đã cấp ${so_tien.toLocaleString()}đ vào quỹ két của tiệm thành công!`,
      id: expenseId,
    })
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 })
})

export const DELETE = withLogging('/api/chu-tiem/chi-tieu', 'DELETE_OWNER_EXPENSE', async (requestId, request: Request) => {
  const body = await request.json().catch(() => ({}))
  const id = body?.id

  if (!id) {
    return NextResponse.json({ error: 'Thiếu mã phiếu cần xóa' }, { status: 400 })
  }

  const db = await getDb()
  const record = await db.get<any>('SELECT * FROM chi_tieu_chu_tiem WHERE id = ?', [id])
  if (!record) {
    return NextResponse.json({ error: 'Không tìm thấy phiếu chi tiêu này' }, { status: 404 })
  }

  await withTransaction(async (tx) => {
    // Nếu là mua vật tư thì xóa các phiếu kho liên quan và đồng bộ lại tồn kho
    if (record.loai === 'mua_vat_tu' && record.items_json) {
      try {
        const items = JSON.parse(record.items_json)
        for (const item of items) {
          await tx.run('DELETE FROM phieu_kho WHERE ma_phieu = ? AND vat_tu_id = ?', [record.id, item.vat_tu_id])
          if (item.vat_tu_bien_the_id) {
            await dongBoTonKhoBienThe(tx, item.vat_tu_bien_the_id)
          } else {
            await dongBoTonKho(tx, item.vat_tu_id)
          }
        }
      } catch (err) {
        console.error('Lỗi hoàn kho khi xóa phiếu mua vật tư chủ tiệm:', err)
      }
    }

    // Xóa bản ghi trong chi_tieu_chu_tiem
    await tx.run('DELETE FROM chi_tieu_chu_tiem WHERE id = ?', [id])
  })

  return NextResponse.json({
    success: true,
    message: 'Đã xóa phiếu chi tiêu thành công!',
  })
})

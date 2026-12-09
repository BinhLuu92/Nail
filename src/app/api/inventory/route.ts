import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { ghiPhieuKho, tinhTonKho, dongBoTonKho, SQL_TON_KHO } from '@/lib/kho'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface VatTuRow {
  id: string
  ten: string
  don_vi_tinh: string
  ton_kho: number
  ton_toi_thieu: number
  gia_nhap: number
}

const vatTuSchema = z.object({
  id: z.string().min(1),
  ten: z.string().min(1),
  don_vi_tinh: z.string().min(1),
  ton_kho: z.number().int().nonnegative(),
  ton_toi_thieu: z.number().int().nonnegative(),
  gia_nhap: z.number().int().nonnegative(),
})

const createSchema = z.object({
  action: z.literal('create'),
  ten: z.string().min(1),
  ma_vat_tu: z.string().optional().default(''),
  nhom_vat_tu: z.string().optional().default(''),
  don_vi_tinh: z.string().min(1),
  ton_kho_ban_dau: z.number().int().nonnegative().default(0),
  ton_toi_thieu: z.number().int().nonnegative().default(5),
  gia_nhap: z.number().int().nonnegative().default(0),
  nhan_vien_id: z.string().nullable().optional(),
  cac_dac_tinh: z.any().optional().default([]),
})

const createWithVariantsSchema = z.object({
  action: z.literal('create_with_variants'),
  ten: z.string().min(1),
  ma_vat_tu: z.string().optional().default(''),
  nhom_vat_tu: z.string().optional().default(''),
  don_vi_tinh: z.string().min(1),
  nhan_vien_id: z.string().nullable().optional(),
  cac_dac_tinh: z.any().optional().default([]),
  variants: z.array(
    z.object({
      sku: z.string().min(1),
      ten_bien_the: z.string().min(1),
      dac_tinh_json: z.record(z.string(), z.string()).optional().default({}),
      dac_tinh_tom_tat: z.string().optional().default(''),
      gia_nhap: z.number().int().nonnegative().default(0),
      gia_ban: z.number().int().nonnegative().default(0),
      ton_kho_ban_dau: z.number().int().nonnegative().default(0),
      ton_toi_thieu: z.number().int().nonnegative().default(5),
    })
  ).min(1),
})

const transactionSchema = z.object({
  action: z.literal('transaction'),
  loai: z.enum(['nhap', 'xuat', 'dieu_chinh']),
  vat_tu_id: z.string().min(1),
  bien_the_id: z.string().nullable().optional(),
  so_luong: z.number().int(),
  don_gia: z.number().int().nonnegative().optional(),
  nhan_vien_id: z.string().nullable().optional(),
  ghi_chu: z.string().nullable().optional(),
})

class InventoryError extends Error {}

export const GET = withLogging('/api/inventory', 'GET_INVENTORY', async () => {
  const db = await getDb()
  // Tồn kho tính từ tổng phiếu (không đọc cột rời)
  const rows = await db.all<any[]>(
    `SELECT v.id, v.ten, v.don_vi_tinh, v.ton_toi_thieu, v.gia_nhap, v.ma_vat_tu, v.nhom_vat_tu, v.co_bien_the, v.cac_dac_tinh,
            COALESCE(p.ton, 0) AS ton_kho
     FROM vat_tu v
     LEFT JOIN (SELECT vat_tu_id, ${SQL_TON_KHO} AS ton FROM phieu_kho GROUP BY vat_tu_id) p ON p.vat_tu_id = v.id
     WHERE COALESCE(v.da_xoa, 0) = 0
     ORDER BY v.rowid ASC`
  )

  const allVariants = await db.all<any[]>(
    `SELECT id, vat_tu_id, ma_sku, ten_bien_the, dac_tinh_json, dac_tinh_tom_tat, gia_nhap, gia_ban, ton_kho, ton_toi_thieu
     FROM vat_tu_bien_the
     WHERE is_active = 1 AND COALESCE(da_xoa, 0) = 0
     ORDER BY rowid ASC`
  )

  const variantsByVatTu: Record<string, any[]> = {}
  for (const v of allVariants) {
    if (!variantsByVatTu[v.vat_tu_id]) {
      variantsByVatTu[v.vat_tu_id] = []
    }
    let parsedDacTinh = {}
    try {
      parsedDacTinh = typeof v.dac_tinh_json === 'string' ? JSON.parse(v.dac_tinh_json || '{}') : v.dac_tinh_json
    } catch {}
    variantsByVatTu[v.vat_tu_id].push({
      ...v,
      dac_tinh_json: parsedDacTinh,
    })
  }

  return NextResponse.json(
    rows.map((r) => {
      let parsedAttrs: any[] = []
      try {
        parsedAttrs = r.cac_dac_tinh ? JSON.parse(r.cac_dac_tinh) : []
      } catch {
        parsedAttrs = []
      }

      return {
        id: r.id,
        ten: r.ten,
        don_vi_tinh: r.don_vi_tinh,
        ton_kho: Number(r.ton_kho || 0),
        ton_toi_thieu: Number(r.ton_toi_thieu ?? 5),
        gia_nhap: Number(r.gia_nhap || 0),
        ma_vat_tu: r.ma_vat_tu || '',
        nhom_vat_tu: r.nhom_vat_tu || '',
        co_bien_the: Boolean(r.co_bien_the) || parsedAttrs.length > 0,
        cac_dac_tinh: parsedAttrs,
        bien_the: variantsByVatTu[r.id] || [],
      }
    })
  )
})

export const POST = withLogging('/api/inventory', 'POST_INVENTORY', async (requestId, request: Request) => {
  const body: unknown = await request.json()

  try {
    // 1. Sửa thông tin vật tư (gửi danh sách). Nếu tồn thay đổi → ghi phiếu điều chỉnh.
    if (Array.isArray(body)) {
      const items = z.array(vatTuSchema).parse(body)
      await withTransaction(async (db) => {
        for (const vt of items) {
          const current = await db.get<VatTuRow>('SELECT * FROM vat_tu WHERE id = ?', [vt.id])
          const tonHienTai = current ? await tinhTonKho(db, vt.id) : 0
          await db.run(
            `INSERT INTO vat_tu (id, ten, don_vi_tinh, ton_kho, ton_toi_thieu, gia_nhap)
             VALUES (?, ?, ?, 0, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               ten = excluded.ten,
               don_vi_tinh = excluded.don_vi_tinh,
               ton_toi_thieu = excluded.ton_toi_thieu,
               gia_nhap = excluded.gia_nhap`,
            [vt.id, vt.ten, vt.don_vi_tinh, vt.ton_toi_thieu, vt.gia_nhap]
          )
          // Đổi số tồn = ghi phiếu điều chỉnh, tồn mới tính lại từ phiếu
          const chenhLech = vt.ton_kho - tonHienTai
          if (chenhLech !== 0) {
            await ghiPhieuKho(db, {
              vat_tu_id: vt.id,
              ten_vat_tu: vt.ten,
              loai: current ? 'dieu_chinh' : 'nhap',
              so_luong: current ? chenhLech : vt.ton_kho,
              nhan_vien_id: null,
              ly_do: current ? 'Sửa tồn kho thủ công' : 'Nhập kho ban đầu',
            })
          }
          await dongBoTonKho(db, vt.id)
        }
      })
      return NextResponse.json({ success: true })
    }

    const action = (body as { action?: unknown })?.action

    // 2. Tạo vật tư đơn cơ bản
    if (action === 'create') {
      const input = createSchema.parse(body)
      const id = `vt-${Date.now()}`
      const code = input.ma_vat_tu || `VT-${Date.now().toString().slice(-6)}`
      const nhom = input.nhom_vat_tu || 'Khác'
      const attrsStr = typeof input.cac_dac_tinh === 'string' ? input.cac_dac_tinh : JSON.stringify(input.cac_dac_tinh || [])
      const hasAttrs = Array.isArray(input.cac_dac_tinh) && input.cac_dac_tinh.length > 0 ? 1 : 0

      await withTransaction(async (db) => {
        await db.run(
          'INSERT INTO vat_tu (id, ten, ma_vat_tu, nhom_vat_tu, don_vi_tinh, ton_kho, ton_toi_thieu, gia_nhap, co_bien_the, cac_dac_tinh) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
          [id, input.ten, code, nhom, input.don_vi_tinh, input.ton_toi_thieu, input.gia_nhap, hasAttrs, attrsStr]
        )
        if (input.ton_kho_ban_dau > 0) {
          await ghiPhieuKho(db, {
            vat_tu_id: id,
            ten_vat_tu: input.ten,
            loai: 'nhap',
            so_luong: input.ton_kho_ban_dau,
            nhan_vien_id: input.nhan_vien_id || null,
            ly_do: 'Nhập kho ban đầu',
            don_gia: input.gia_nhap,
          })
        }
        await dongBoTonKho(db, id)
      })
      return NextResponse.json({ success: true, id })
    }

    // 2.2 Tạo vật tư có đặc tính / biến thể (Matrix Item Generator)
    if (action === 'create_with_variants') {
      const input = createWithVariantsSchema.parse(body)
      const vatTuId = `vt-${Date.now()}`
      const attrsStr = typeof input.cac_dac_tinh === 'string' ? input.cac_dac_tinh : JSON.stringify(input.cac_dac_tinh || [])

      await withTransaction(async (db) => {
        const avgGiaNhap = Math.round(input.variants.reduce((s, v) => s + v.gia_nhap, 0) / input.variants.length) || 0
        const minTonToiThieu = Math.min(...input.variants.map((v) => v.ton_toi_thieu)) || 5

        await db.run(
          `INSERT INTO vat_tu (id, ten, don_vi_tinh, ton_kho, ton_toi_thieu, gia_nhap, ma_vat_tu, nhom_vat_tu, co_bien_the, cac_dac_tinh)
           VALUES (?, ?, ?, 0, ?, ?, ?, ?, 1, ?)`,
          [vatTuId, input.ten, input.don_vi_tinh, minTonToiThieu, avgGiaNhap, input.ma_vat_tu || `VT-${Date.now().toString().slice(-4)}`, input.nhom_vat_tu || 'Chung', attrsStr]
        )

        for (let i = 0; i < input.variants.length; i++) {
          const v = input.variants[i]
          const variantId = `vtb-${Date.now()}-${i}`
          await db.run(
            `INSERT INTO vat_tu_bien_the (id, vat_tu_id, ma_sku, ten_bien_the, dac_tinh_json, dac_tinh_tom_tat, gia_nhap, gia_ban, ton_kho, ton_toi_thieu)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              variantId,
              vatTuId,
              v.sku,
              v.ten_bien_the,
              JSON.stringify(v.dac_tinh_json || {}),
              v.dac_tinh_tom_tat || '',
              v.gia_nhap,
              v.gia_ban,
              v.ton_kho_ban_dau,
              v.ton_toi_thieu,
            ]
          )

          if (v.ton_kho_ban_dau > 0) {
            await ghiPhieuKho(db, {
              vat_tu_id: vatTuId,
              ten_vat_tu: input.ten,
              bien_the_id: variantId,
              ten_bien_the: v.ten_bien_the,
              dac_tinh_tom_tat: v.dac_tinh_tom_tat,
              loai: 'nhap',
              so_luong: v.ton_kho_ban_dau,
              don_gia: v.gia_nhap,
              nhan_vien_id: input.nhan_vien_id || null,
              ly_do: 'Nhập kho ban đầu theo biến thể',
            })
          }
        }

        // Đồng bộ tổng tồn
        const sumTonRow = await db.get<{ sum: number }>('SELECT COALESCE(SUM(ton_kho), 0) as sum FROM vat_tu_bien_the WHERE vat_tu_id = ?', [vatTuId])
        await db.run('UPDATE vat_tu SET ton_kho = ? WHERE id = ?', [Number(sumTonRow?.sum || 0), vatTuId])
      })
      return NextResponse.json({ success: true, id: vatTuId })
    }

    // 3. Nhập / xuất / điều chỉnh
    if (action === 'transaction') {
      const input = transactionSchema.parse(body)
      const result = await withTransaction(async (db) => {
        const target = await db.get<VatTuRow>('SELECT * FROM vat_tu WHERE id = ?', [input.vat_tu_id])
        if (!target) throw new InventoryError('Không tìm thấy vật tư')

        let targetVariant: any = null
        if (input.bien_the_id) {
          targetVariant = await db.get('SELECT * FROM vat_tu_bien_the WHERE id = ?', [input.bien_the_id])
          if (!targetVariant) throw new InventoryError('Không tìm thấy biến thể đặc tính')
        }

        const tonHienTai = targetVariant ? targetVariant.ton_kho : await tinhTonKho(db, input.vat_tu_id)

        if (input.loai === 'nhap') {
          if (input.so_luong <= 0) throw new InventoryError('Số lượng nhập phải lớn hơn 0')
        } else if (input.loai === 'xuat') {
          if (input.so_luong <= 0) throw new InventoryError('Số lượng xuất phải lớn hơn 0')
          if (input.so_luong > tonHienTai) {
            const tenObj = targetVariant ? `${target.ten} (${targetVariant.dac_tinh_tom_tat})` : target.ten
            throw new InventoryError(`Số lượng xuất (${input.so_luong}) vượt quá tồn kho hiện tại của ${tenObj} (${tonHienTai})!`)
          }
        }

        const donGia = input.don_gia ?? (targetVariant ? targetVariant.gia_nhap : target.gia_nhap)

        const phieuId = await ghiPhieuKho(db, {
          vat_tu_id: target.id,
          ten_vat_tu: target.ten,
          bien_the_id: targetVariant ? targetVariant.id : null,
          ten_bien_the: targetVariant ? targetVariant.ten_bien_the : null,
          dac_tinh_tom_tat: targetVariant ? targetVariant.dac_tinh_tom_tat : null,
          loai: input.loai,
          so_luong: input.so_luong,
          don_gia: donGia,
          nhan_vien_id: input.nhan_vien_id || null,
          ly_do: input.ghi_chu || null,
        })

        if (targetVariant) {
          const { tonBienThe, tonCha } = await (await import('@/lib/kho')).dongBoTonKhoBienThe(db, targetVariant.id)
          return { phieu_id: phieuId, ton_kho: tonCha, ton_bien_the: tonBienThe }
        } else {
          const tonMoi = await dongBoTonKho(db, input.vat_tu_id)
          return { phieu_id: phieuId, ton_kho: tonMoi }
        }
      })
      return NextResponse.json({ success: true, ...result })
    }

    // 4. Cập nhật thông tin vật tư
    if (action === 'update') {
      const updateSchema = z.object({
        id: z.string().min(1),
        ten: z.string().min(1),
        ma_vat_tu: z.string().optional().default(''),
        nhom_vat_tu: z.string().optional().default(''),
        don_vi_tinh: z.string().min(1),
        ton_toi_thieu: z.number().int().nonnegative().default(5),
        gia_nhap: z.number().int().nonnegative().default(0),
        cac_dac_tinh: z.any().optional(),
      })
      const input = updateSchema.parse(body)
      const db = await getDb()

      if (input.cac_dac_tinh !== undefined) {
        const attrsStr = typeof input.cac_dac_tinh === 'string' ? input.cac_dac_tinh : JSON.stringify(input.cac_dac_tinh || [])
        const hasAttrs = Array.isArray(input.cac_dac_tinh) && input.cac_dac_tinh.length > 0 ? 1 : 0
        await db.run(
          `UPDATE vat_tu SET
             ten = ?, ma_vat_tu = ?, nhom_vat_tu = ?, don_vi_tinh = ?,
             ton_toi_thieu = ?, gia_nhap = ?, cac_dac_tinh = ?, co_bien_the = ?
           WHERE id = ?`,
          [input.ten, input.ma_vat_tu, input.nhom_vat_tu, input.don_vi_tinh, input.ton_toi_thieu, input.gia_nhap, attrsStr, hasAttrs, input.id]
        )
      } else {
        await db.run(
          `UPDATE vat_tu SET
             ten = ?, ma_vat_tu = ?, nhom_vat_tu = ?, don_vi_tinh = ?,
             ton_toi_thieu = ?, gia_nhap = ?
           WHERE id = ?`,
          [input.ten, input.ma_vat_tu, input.nhom_vat_tu, input.don_vi_tinh, input.ton_toi_thieu, input.gia_nhap, input.id]
        )
      }
      return NextResponse.json({ success: true })
    }

    // 4.1 Khớp hoặc tự sinh biến thể theo đặc tính động (Dynamic Variant Resolver)
    if (action === 'resolve_or_create_variant') {
      const resolveSchema = z.object({
        vat_tu_id: z.string().min(1),
        dac_tinh: z.record(z.string(), z.string()),
        gia_nhap: z.number().int().nonnegative().optional(),
      })
      const input = resolveSchema.parse(body)
      const db = await getDb()
      const vatTu = await db.get<any>('SELECT * FROM vat_tu WHERE id = ?', [input.vat_tu_id])
      if (!vatTu) throw new InventoryError('Không tìm thấy vật tư gốc')

      const entries = Object.entries(input.dac_tinh).filter(([k, v]) => k.trim() && v.trim())
      const summary = entries.map(([k, v]) => `${k}: ${v}`).join(' • ') || 'Mặc định'
      const skuSuffix = entries.map(([k, v]) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)).join('-')
      const baseSku = vatTu.ma_vat_tu || (vatTu.ten.substring(0, 4) || 'VT').toUpperCase().replace(/\s+/g, '')
      const computedSku = `${baseSku}-${skuSuffix || Date.now().toString().slice(-4)}`

      // Tìm biến thể đã có trong DB
      const allVariants = await db.all<any[]>('SELECT * FROM vat_tu_bien_the WHERE vat_tu_id = ? AND is_active = 1', [input.vat_tu_id])
      let matched = allVariants.find((v) => {
        try {
          const parsed = JSON.parse(v.dac_tinh_json || '{}')
          const pKeys = Object.keys(parsed)
          if (pKeys.length !== entries.length) return false
          return entries.every(([k, val]) => parsed[k] === val)
        } catch {
          return false
        }
      })

      if (!matched) {
        const variantId = `vtb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        const defaultPrice = input.gia_nhap !== undefined ? input.gia_nhap : (vatTu.gia_nhap || 0)
        await db.run(
          `INSERT INTO vat_tu_bien_the (id, vat_tu_id, ma_sku, ten_bien_the, dac_tinh_json, dac_tinh_tom_tat, gia_nhap, gia_ban, ton_kho, ton_toi_thieu)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
          [
            variantId,
            input.vat_tu_id,
            computedSku,
            `${vatTu.ten} (${summary})`,
            JSON.stringify(input.dac_tinh),
            summary,
            defaultPrice,
            Math.round(defaultPrice * 1.5),
            vatTu.ton_toi_thieu || 5,
          ]
        )
        matched = await db.get<any>('SELECT * FROM vat_tu_bien_the WHERE id = ?', [variantId])
      }

      // Cập nhật gợi ý đặc tính vào vat_tu.cac_dac_tinh để lần sau tự gợi ý
      let currentAttrs: any[] = []
      try {
        currentAttrs = JSON.parse(vatTu.cac_dac_tinh || '[]')
      } catch {}
      let changed = false
      for (const [attrName, attrVal] of entries) {
        let existing = currentAttrs.find((a: any) => a.ten === attrName || a.name === attrName)
        if (!existing) {
          existing = { ten: attrName, goi_y: [attrVal] }
          currentAttrs.push(existing)
          changed = true
        } else {
          const list = existing.goi_y || existing.values || []
          if (!list.includes(attrVal)) {
            list.push(attrVal)
            existing.goi_y = list
            changed = true
          }
        }
      }
      if (changed) {
        await db.run('UPDATE vat_tu SET cac_dac_tinh = ?, co_bien_the = 1 WHERE id = ?', [JSON.stringify(currentAttrs), input.vat_tu_id])
      }

      return NextResponse.json({
        success: true,
        variant: {
          ...matched,
          dac_tinh_json: typeof matched.dac_tinh_json === 'string' ? JSON.parse(matched.dac_tinh_json || '{}') : matched.dac_tinh_json,
        },
      })
    }

    // 5. Xóa vật tư (Soft delete)
    if (action === 'delete') {
      const deleteSchema = z.object({ id: z.string().min(1) })
      const input = deleteSchema.parse(body)
      const db = await getDb()
      await db.run('UPDATE vat_tu SET da_xoa = 1 WHERE id = ?', [input.id])
      await db.run('UPDATE vat_tu_bien_the SET da_xoa = 1 WHERE vat_tu_id = ?', [input.id])
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Thao tác kho không hợp lệ' }, { status: 400 })
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dữ liệu kho không hợp lệ', issues: err.issues }, { status: 400 })
    }
    if (err instanceof InventoryError) {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    throw err
  }
})

export const DELETE = withLogging('/api/inventory', 'DELETE_INVENTORY', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const id = url.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Thiếu ID vật tư cần xóa' }, { status: 400 })
  const db = await getDb()
  await db.run('UPDATE vat_tu SET da_xoa = 1 WHERE id = ?', [id])
  await db.run('UPDATE vat_tu_bien_the SET da_xoa = 1 WHERE vat_tu_id = ?', [id])
  return NextResponse.json({ success: true })
})

/**
 * Test tích hợp lớp lưu trữ SQLite: gọi trực tiếp các API route trên 1 file DB tạm
 * (db.ts đọc THS_DB_DIR → đặt biến này trước khi import động các route).
 */
import fs from 'fs'
import os from 'os'
import path from 'path'
import { describe, it, expect, afterAll } from 'vitest'

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ths-sqlite-test-'))
process.env.THS_DB_DIR = tmpDir

const BASE = 'http://localhost'
const CHU_TIEM = { id: 'acc-admin', ho_ten: 'Chủ tiệm', vai_tro: 'chu_tiem', nhan_vien_id: 'nv-1' }
const KTV2 = { id: 'acc-ktv2', ho_ten: 'Thợ 2', vai_tro: 'ky_thuat_vien', nhan_vien_id: 'nv-2' }

function req(url: string, init?: { method?: string; body?: unknown; user?: object }): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (init?.user) headers.cookie = `ths_current_user=${encodeURIComponent(JSON.stringify(init.user))}`
  return new Request(`${BASE}${url}`, {
    method: init?.method || 'GET',
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
}

async function json<T = unknown>(res: Response): Promise<T> {
  return (await res.json()) as T
}

function makeBill(id: string, overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString()
  return {
    id,
    customer_name: 'Khách Test',
    customer_phone: '0900000001',
    customer_deposit: 0,
    customer_vip_balance: 0,
    ca_id: 'ca-1',
    groups: [
      {
        id: 'g1',
        nhan_vien_id: 'nv-2',
        nhom_dich_vu_id: 'nhom-nail',
        ten_nhom: 'Nail',
        isExpanded: true,
        tong_phu: 200000,
        hoa_hong: 20000,
        ty_le_hh_snapshot: 0.1,
        items: [{ id: 'i1', dich_vu_id: 'dv-1', ten_dich_vu: 'Sơn gel', gia_niem_yet: 200000, gia_thuc_thu: 200000, so_luong: 1 }],
      },
    ],
    discount_amount: 0,
    discount_type: 'VND',
    use_deposit: false,
    status: 'dang_thuc_hien',
    created_at: now,
    updated_at: now,
    created_by: 'Lễ tân',
    ...overrides,
  }
}

// Ổ mạng chậm: lần import đầu các route Next.js có thể mất vài chục giây
describe('SQLite persistence', { timeout: 300_000 }, () => {
  afterAll(() => {
    delete process.env.THS_DB_DIR
  })

  it('collections: lưu, đọc lại, cập nhật ca làm việc', async () => {
    const { GET, POST } = await import('@/app/api/collections/[name]/route')
    const ctx = { params: Promise.resolve({ name: 'ca-lam-viec' }) }
    const shift = {
      id: 'ca-1',
      ngay: '2026-10-02',
      ten_ca: 'Ca Sáng',
      nhan_vien_mo_ca: 'Lễ tân',
      ton_dau: 500000,
      ton_cuoi: 0,
      trang_thai: 'dang_mo',
      mo_ca_luc: new Date().toISOString(),
    }

    expect((await POST(req('/api/collections/ca-lam-viec', { method: 'POST', body: [shift] }), ctx)).status).toBe(200)
    await POST(
      req('/api/collections/ca-lam-viec', { method: 'POST', body: [{ ...shift, trang_thai: 'da_dong', ton_cuoi: 650000 }] }),
      { params: Promise.resolve({ name: 'ca-lam-viec' }) }
    )

    const list = await json<Record<string, unknown>[]>(await GET(req('/api/collections/ca-lam-viec'), { params: Promise.resolve({ name: 'ca-lam-viec' }) }))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: 'ca-1', trang_thai: 'da_dong', ton_cuoi: 650000, ton_dau: 500000 })
  })

  it('collections: từ chối dữ liệu sai và phân hệ không tồn tại', async () => {
    const { POST, GET } = await import('@/app/api/collections/[name]/route')
    const bad = await POST(
      req('/api/collections/phieu-thu-chi', { method: 'POST', body: [{ id: 'p1', loai: 'thu', so_tien: -5 }] }),
      { params: Promise.resolve({ name: 'phieu-thu-chi' }) }
    )
    expect(bad.status).toBe(400)
    expect((await GET(req('/api/collections/khong-co'), { params: Promise.resolve({ name: 'khong-co' }) })).status).toBe(404)
  })

  it('collections: JSON và boolean được giữ nguyên (đối chiếu ngân hàng, chấm công)', async () => {
    const { POST, GET } = await import('@/app/api/collections/[name]/route')
    const phien = {
      id: 'phien-1',
      ten_file: 'saoke.xlsx',
      ngay_import: new Date().toISOString(),
      tong_giao_dich: 1,
      da_khop: 0,
      cho_xu_ly: 1,
      bo_qua: 0,
      chi_tiet: [
        { id: 'dc-1', giao_dich_id: 'gd-1', bill_id: null, so_tien_ngan_hang: 300000, so_tien_bill: null, trang_thai: 'cho_xu_ly', khop_tu_dong: false, created_at: new Date().toISOString() },
      ],
    }
    await POST(req('/', { method: 'POST', body: [phien] }), { params: Promise.resolve({ name: 'doi-chieu-ngan-hang' }) })
    const phienList = await json<typeof phien[]>(await GET(req('/'), { params: Promise.resolve({ name: 'doi-chieu-ngan-hang' }) }))
    expect(phienList[0].chi_tiet).toEqual(phien.chi_tiet)

    await POST(
      req('/', {
        method: 'POST',
        body: [{
          id: 'att-1',
          nhan_vien_id: 'nv-2',
          nhan_vien_ten: 'Thợ 2',
          ngay: '2026-10-02',
          ca: 'chieu',
          check_in: new Date().toISOString(),
          anh_check_in: '/uploads/cham-cong/check_in_nv-2_1.jpg',
          trang_thai: 'da_check_in',
          di_muon: true,
        }],
      }),
      { params: Promise.resolve({ name: 'cham-cong' }) }
    )
    const att = await json<{ di_muon: boolean; ca?: string; anh_check_in?: string }[]>(
      await GET(req('/'), { params: Promise.resolve({ name: 'cham-cong' }) })
    )
    expect(att[0].di_muon).toBe(true)
    expect(att[0].ca).toBe('chieu')
    expect(att[0].anh_check_in).toBe('/uploads/cham-cong/check_in_nv-2_1.jpg')
  })

  it('bills: lưu được, đọc lại sau khi tạo, tính tiền mặt/chuyển khoản từ payments', async () => {
    const { GET, POST } = await import('@/app/api/bills/route')
    const bill = makeBill('BILL-T1', {
      status: 'da_thanh_toan',
      payments: [
        { phuong_thuc: 'tien_mat', so_tien: 120000 },
        { phuong_thuc: 'chuyen_khoan', so_tien: 80000 },
      ],
      image_note: 'Khách không cho chụp',
    })
    const res = await POST(req('/api/bills', { method: 'POST', body: [bill], user: CHU_TIEM }))
    expect(res.status).toBe(200)

    const bills = await json<Record<string, unknown>[]>(await GET())
    const saved = bills.find((b) => b.id === 'BILL-T1')
    expect(saved).toMatchObject({ status: 'da_thanh_toan', cash_amount: 120000, transfer_amount: 80000, image_note: 'Khách không cho chụp', images: [] })
  })

  it('bills: chặn sửa tiền của bill đã thanh toán nhưng cho xóa mềm, và ghi lịch sử', async () => {
    const { POST } = await import('@/app/api/bills/route')
    const { GET: GET_AUDIT } = await import('@/app/api/bills/[id]/audit/route')
    const base = makeBill('BILL-T1', { status: 'da_thanh_toan' })

    const changedPrice = structuredClone(base)
    changedPrice.groups[0].items[0].gia_thuc_thu = 1000
    const rejected = await POST(req('/api/bills', { method: 'POST', body: [changedPrice] }))
    expect(rejected.status).toBe(409)

    // Đổi cờ giao diện isExpanded không bị coi là sửa tiền
    const uiOnly = structuredClone(base)
    uiOnly.groups[0].isExpanded = false
    expect((await POST(req('/api/bills', { method: 'POST', body: [uiOnly] }))).status).toBe(200)

    const softDeleted = { ...base, is_deleted: true, deleted_reason: 'Test xóa' }
    expect((await POST(req('/api/bills', { method: 'POST', body: [softDeleted], user: CHU_TIEM }))).status).toBe(200)

    const audit = await json<{ hanh_dong: string; nguoi_thuc_hien: string | null }[]>(await GET_AUDIT(req('/api/bills/BILL-T1/audit')))
    expect(audit.map((a) => a.hanh_dong)).toEqual(expect.arrayContaining(['INSERT', 'DELETE']))
    expect(audit.find((a) => a.hanh_dong === 'DELETE')?.nguoi_thuc_hien).toBe('Chủ tiệm')
  })

  it('bills: thu tiền qua /pay chỉ được 1 lần', async () => {
    const { POST } = await import('@/app/api/bills/route')
    const { POST: PAY } = await import('@/app/api/bills/[id]/pay/route')
    await POST(req('/api/bills', { method: 'POST', body: [makeBill('BILL-T2')] }))

    const payBody = { payments: [{ phuong_thuc: 'tien_mat', so_tien: 200000 }] }
    expect((await PAY(req('/api/bills/BILL-T2/pay', { method: 'POST', body: payBody }))).status).toBe(200)
    expect((await PAY(req('/api/bills/BILL-T2/pay', { method: 'POST', body: payBody }))).status).toBe(409)
  })

  it('hoàn tiền: tạo bill điều chỉnh âm, giữ nguyên bill gốc, chặn hoàn quá số đã trả', async () => {
    const { POST: REFUND, GET: REFUND_INFO } = await import('@/app/api/bills/[id]/refund/route')
    const { GET } = await import('@/app/api/bills/route')

    const over = await REFUND(req('/api/bills/BILL-T2/refund', { method: 'POST', body: { so_tien: 999999, ly_do: 'Quá số' } }))
    expect(over.status).toBe(400)

    const ok = await REFUND(req('/api/bills/BILL-T2/refund', { method: 'POST', body: { so_tien: 50000, ly_do: 'Khách không hài lòng' }, user: CHU_TIEM }))
    expect(ok.status).toBe(200)
    expect((await json<{ bill_dieu_chinh_id: string }>(ok)).bill_dieu_chinh_id).toBe('BILL-T2-HT1')

    const bills = await json<Record<string, unknown>[]>(await GET())
    const goc = bills.find((b) => b.id === 'BILL-T2')
    const adj = bills.find((b) => b.id === 'BILL-T2-HT1') as { status: string; bill_dieu_chinh_cho_id: string; cash_amount: number; groups: { tong_phu: number; hoa_hong: number }[] }
    expect(goc).toMatchObject({ status: 'da_thanh_toan' }) // bill gốc không đổi
    expect(goc?.refund_amount).toBeUndefined()
    expect(adj).toMatchObject({ status: 'da_hoan_tien', bill_dieu_chinh_cho_id: 'BILL-T2', cash_amount: -50000 })
    expect(adj.groups[0]).toMatchObject({ tong_phu: -50000, hoa_hong: -5000 }) // 10% snapshot

    const info = await json<{ da_hoan: number; con_lai: number }>(await REFUND_INFO(req('/api/bills/BILL-T2/refund')))
    expect(info).toMatchObject({ da_hoan: 50000, con_lai: 150000 })
  })

  it('kho: nhập / xuất / chặn xuất vượt tồn / kiểm kê đều ghi phieu_kho', async () => {
    const { GET, POST } = await import('@/app/api/inventory/route')
    const { GET: LICH_SU } = await import('@/app/api/inventory/lich-su/route')
    const { POST: KIEM_KE } = await import('@/app/api/inventory/kiem-ke/route')

    const created = await json<{ id: string }>(
      await POST(req('/api/inventory', { method: 'POST', body: { action: 'create', ten: 'Sơn test', don_vi_tinh: 'Chai', ton_kho_ban_dau: 10, gia_nhap: 100000 } }))
    )
    const vtId = created.id

    expect((await POST(req('/api/inventory', { method: 'POST', body: { action: 'transaction', loai: 'xuat', vat_tu_id: vtId, so_luong: 3, nhan_vien_id: 'nv-2', ghi_chu: 'Dùng cho khách' } }))).status).toBe(200)
    expect((await POST(req('/api/inventory', { method: 'POST', body: { action: 'transaction', loai: 'xuat', vat_tu_id: vtId, so_luong: 99 } }))).status).toBe(400)

    const kk = await KIEM_KE(
      req('/api/inventory/kiem-ke', {
        method: 'POST',
        body: {
          nhan_vien_id: 'nv-1',
          nhan_vien_ten: 'Chủ tiệm',
          trang_thai: 'da_xac_nhan',
          dong: [{ vat_tu_id: vtId, ten_vat_tu: 'Sơn test', ton_ly_thuyet: 7, ton_thuc_te: 5, chenh_lech: -2, ly_do: 'Hỏng' }],
        },
      })
    )
    expect((await json<{ adjustment_ids: string[] }>(kk)).adjustment_ids).toHaveLength(1)

    const items = await json<{ id: string; ton_kho: number }[]>(await GET())
    expect(items.find((i) => i.id === vtId)?.ton_kho).toBe(5)

    const logs = await json<{ vat_tu_id: string; loai: string; so_luong: number; nhan_vien_ten: string }[]>(await LICH_SU(req(`/api/inventory/lich-su?vat_tu_id=${vtId}`)))
    expect(logs.map((l) => [l.loai, l.so_luong]).sort()).toEqual([['dieu_chinh', -2], ['nhap', 10], ['xuat', 3]].sort())
    expect(logs.find((l) => l.loai === 'xuat')?.nhan_vien_ten).toBe('Trần Thu Thủy')
  })

  it('doanh số: KTV chỉ thấy của mình, lễ tân bị chặn', async () => {
    const { GET } = await import('@/app/api/doanh-so/route')
    const thang = new Date().toISOString().slice(0, 7)

    const own = await json<{ nhan_vien_id: string; tong_hoa_hong: number }>(
      await GET(req(`/api/doanh-so?thang=${thang}&nhan_vien_id=nv-1`, { user: KTV2 }))
    )
    expect(own.nhan_vien_id).toBe('nv-2')
    expect(own.tong_hoa_hong).toBe(15000) // BILL-T2: 20.000 − 5.000 bị trừ do hoàn tiền

    const leTan = await GET(req(`/api/doanh-so?thang=${thang}`, { user: { ...CHU_TIEM, vai_tro: 'le_tan' } }))
    expect(leTan.status).toBe(403)
  })

  it('nhân viên: bỏ khỏi danh sách = xóa mềm, dòng vẫn còn trong DB', async () => {
    const { GET, POST } = await import('@/app/api/staff/route')
    const { getDb } = await import('@/lib/db')
    const staff = await json<{ id: string }[]>(await GET())
    const keep = staff.filter((s) => s.id !== 'nv-3')

    expect((await POST(req('/api/staff', { method: 'POST', body: keep }))).status).toBe(200)
    const after = await json<{ id: string }[]>(await GET())
    expect(after.map((s) => s.id)).not.toContain('nv-3')

    const db = await getDb()
    const row = await db.get<{ da_xoa: number }>('SELECT da_xoa FROM nhan_vien WHERE id = ?', ['nv-3'])
    expect(row?.da_xoa).toBe(1)
  })

  it('lịch hẹn: nhận mã nhân viên dạng nv-x, chặn trùng giờ, cho lịch nối tiếp', async () => {
    const { POST, GET } = await import('@/app/api/appointments/route')
    const base = { nhan_vien_id: 'nv-1', ngay: '2026-10-05', ten_khach: 'Hoa', sdt_khach: '0933333333' }
    expect((await POST(req('/api/appointments', { method: 'POST', body: { ...base, gio_bat_dau: '09:00', gio_ket_thuc: '10:00' } }))).status).toBe(200)
    expect((await POST(req('/api/appointments', { method: 'POST', body: { ...base, gio_bat_dau: '09:30', gio_ket_thuc: '10:30' } }))).status).toBe(409)
    expect((await POST(req('/api/appointments', { method: 'POST', body: { ...base, gio_bat_dau: '10:00', gio_ket_thuc: '11:00' } }))).status).toBe(200)

    const list = await json<{ khach_hang: { ho_ten: string } | null }[]>(await GET(req('/api/appointments?date=2026-10-05')))
    expect(list).toHaveLength(2)
    expect(list[0].khach_hang?.ho_ten).toBe('Hoa')
  })

  it('khách hàng: cùng SĐT không tạo bản ghi trùng', async () => {
    const { GET, POST } = await import('@/app/api/customers/route')
    await POST(req('/api/customers', { method: 'POST', body: [{ id: 'kh-a', ho_ten: 'Lan', sdt: '0911111111', tong_chi_tieu: 100000 }] }))
    await POST(req('/api/customers', { method: 'POST', body: [{ id: 'kh-b', ho_ten: 'Lan', sdt: '0911111111', tong_chi_tieu: 300000 }] }))

    const list = await json<{ id: string; sdt: string; tong_chi_tieu: number }[]>(await GET())
    const lan = list.filter((c) => c.sdt === '0911111111')
    expect(lan).toHaveLength(1)
    expect(lan[0]).toMatchObject({ id: 'kh-a', tong_chi_tieu: 300000 })
  })

  it('voucher: chỉ dùng được cho 1 bill', async () => {
    const { POST } = await import('@/app/api/vouchers/route')
    const { PATCH } = await import('@/app/api/vouchers/[ma]/use/route')
    await POST(req('/api/vouchers', { method: 'POST', body: { ma: 'GIAM50', gia_tri: 50000, ngay_phat_hanh: new Date().toISOString() } }))

    const ctx = () => ({ params: Promise.resolve({ ma: 'GIAM50' }) })
    expect((await PATCH(req('/', { method: 'PATCH', body: { bill_id: 'BILL-A' } }), ctx())).status).toBe(200)
    expect((await PATCH(req('/', { method: 'PATCH', body: { bill_id: 'BILL-A' } }), ctx())).status).toBe(200) // sửa lại chính bill đó
    expect((await PATCH(req('/', { method: 'PATCH', body: { bill_id: 'BILL-B' } }), ctx())).status).toBe(400)
  })

  it('logger: mọi request được ghi vào he_thong_log', async () => {
    const { getDb } = await import('@/lib/db')
    const db = await getDb()
    const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM he_thong_log')
    expect(row?.n).toBeGreaterThan(10)
  })
})

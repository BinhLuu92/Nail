import type { Database } from 'sqlite'
import { getDb } from '@/lib/db'

export interface ButToanQuy {
  id: string
  created_at: string
  gio: string
  nguon: 'ton_dau' | 'bill' | 'bill_hoan' | 'nap_the' | 'phieu_thu' | 'phieu_chi' | 'tra_tip'
  loai: 'thu' | 'chi' | 'ton_dau'
  dien_giai: string
  cash_amount: number
  transfer_amount: number
  card_amount: number
  vip_amount: number
  running_cash_balance: number
  thu_tien_mat: number
  chi_tien_mat: number
  chuyen_khoan: number
  quet_the: number
  ton_quy: number
  ref_id?: string
  phieu_id?: string
  is_cancelled?: boolean
  danh_muc?: string
  danh_muc_id?: string
  danh_muc_ten?: string
  nguoi_thuc_hien?: string
  ly_do_huy?: string
}

export interface SoQuyCaResult {
  ca: {
    id: string
    ngay: string
    ten_ca: string
    nhan_vien_mo_ca: string
    nhan_vien_mo_ca_id?: string
    nhan_vien_dong_ca?: string
    nhan_vien_dong_ca_id?: string
    ton_dau: number
    ton_cuoi: number
    ton_ly_thuyet: number
    chenh_lech: number
    tien_de_lai: number
    tien_nop_chu: number
    trang_thai: string
    mo_ca_luc: string
    dong_ca_luc?: string
    ly_do_chenh_lech?: string
    ly_do_lech_ban_giao?: string
    kiem_dem_json?: string
    duyet_boi_id?: string
    duyet_luc?: string
    ghi_chu_duyet?: string
  }
  but_toan: ButToanQuy[]
  tong_thu_tien_mat: number
  tong_chi_tien_mat: number
  tong_chuyen_khoan: number
  tong_quet_the: number
  tong_the_vip: number
  so_bill: number
  ton_ly_thuyet: number
}

function formatHHmm(isoString: string): string {
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return '00:00'
    return d.toLocaleTimeString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  } catch {
    return '00:00'
  }
}

export async function dungSoQuyCa(db: Database, caId: string): Promise<SoQuyCaResult> {
  const ca = await db.get<any>('SELECT * FROM ca_lam_viec WHERE id = ?', [caId])
  if (!ca) {
    throw new Error(`Không tìm thấy ca làm việc ID: ${caId}`)
  }

  const tonDau = Number(ca.ton_dau || 0)

  // 1. Fetch Bills belonging to this ca (by ca_id OR time range if ca_id not backfilled)
  let bills: any[] = []
  if (ca.dong_ca_luc) {
    bills = await db.all<any[]>(
      `SELECT * FROM bills 
       WHERE (ca_id = ? OR (ca_id IS NULL AND is_deleted = 0 AND ((status = 'da_thanh_toan' AND thanh_toan_luc BETWEEN ? AND ?) OR (status = 'da_hoan_tien' AND refunded_at BETWEEN ? AND ?))))
       ORDER BY created_at ASC`,
      [caId, ca.mo_ca_luc, ca.dong_ca_luc, ca.mo_ca_luc, ca.dong_ca_luc]
    )
  } else {
    bills = await db.all<any[]>(
      `SELECT * FROM bills 
       WHERE (ca_id = ? OR (ca_id IS NULL AND is_deleted = 0 AND ((status = 'da_thanh_toan' AND thanh_toan_luc >= ?) OR (status = 'da_hoan_tien' AND refunded_at >= ?))))
       ORDER BY created_at ASC`,
      [caId, ca.mo_ca_luc, ca.mo_ca_luc]
    )
  }

  // 2. Fetch Manual Receipts & Expenses for this shift
  const phieuList = await db.all<any[]>(
    `SELECT p.*, d.ten as danh_muc_ten 
     FROM phieu_thu_chi p
     LEFT JOIN danh_muc_thu_chi d ON p.danh_muc_id = d.id
     WHERE p.ca_id = ?
     ORDER BY p.created_at ASC`,
    [caId]
  )

  // Dynamically resolve actual current name of the shift opener from accounts or staff table
  let openerName = ca.nhan_vien_mo_ca
  try {
    if (ca.nhan_vien_mo_ca_id) {
      const acc = await db.get<any>('SELECT ho_ten FROM accounts WHERE id = ?', [ca.nhan_vien_mo_ca_id])
      if (acc?.ho_ten) {
        openerName = acc.ho_ten
      } else {
        const nv = await db.get<any>('SELECT ho_ten FROM nhan_vien WHERE id = ?', [ca.nhan_vien_mo_ca_id])
        if (nv?.ho_ten) openerName = nv.ho_ten
      }
    } else {
      // If opened with old mock name or admin, resolve from admin account
      const acc = await db.get<any>('SELECT ho_ten FROM accounts WHERE id = "acc-admin" OR ten_dang_nhap = "admin" LIMIT 1')
      if (acc?.ho_ten && (!openerName || openerName.toLowerCase().includes('mai phương') || openerName.toLowerCase() === 'admin')) {
        openerName = acc.ho_ten
      }
    }
    if (openerName && openerName !== ca.nhan_vien_mo_ca) {
      db.run('UPDATE ca_lam_viec SET nhan_vien_mo_ca = ? WHERE id = ?', [openerName, ca.id]).catch(() => {})
    }
  } catch (err) {
    console.warn('Could not resolve current shift opener name:', err)
  }

  const items: ButToanQuy[] = []

  // Add initial opening balance item
  items.push({
    id: `ton_dau_${ca.id}`,
    created_at: ca.mo_ca_luc,
    gio: formatHHmm(ca.mo_ca_luc),
    nguon: 'ton_dau',
    loai: 'ton_dau',
    dien_giai: `Nhận bàn giao ca (${openerName || 'Lễ tân'})`,
    cash_amount: 0,
    transfer_amount: 0,
    card_amount: 0,
    vip_amount: 0,
    running_cash_balance: tonDau,
    thu_tien_mat: 0,
    chi_tien_mat: 0,
    chuyen_khoan: 0,
    quet_the: 0,
    ton_quy: tonDau,
    nguoi_thuc_hien: openerName,
  })

  let totalThuTM = 0
  let totalChiTM = 0
  let totalCK = 0
  let totalQuetThe = 0
  let totalVIP = 0
  let countBill = 0

  // Process Bills
  for (const b of bills) {
    if (b.is_deleted) continue
    const timeStr = b.thanh_toan_luc || b.updated_at || b.created_at

    let payments: any[] = []
    try {
      if (b.payments_json) payments = JSON.parse(b.payments_json)
    } catch {}

    let cash = 0
    let ck = 0
    let quetThe = 0
    let vip = 0

    if (payments.length > 0) {
      for (const p of payments) {
        const amt = Number(p.so_tien || 0)
        if (p.phuong_thuc === 'tien_mat') cash += amt
        else if (p.phuong_thuc === 'chuyen_khoan') ck += amt
        else if (p.phuong_thuc === 'the') quetThe += amt
        else if (p.phuong_thuc === 'tru_so_du_the') vip += amt
      }
    } else {
      // Legacy fallback
      const total = Number(b.customer_deposit || 0)
      if (b.status === 'da_thanh_toan') cash = total
    }

    if (b.status === 'da_thanh_toan') {
      countBill++
      totalThuTM += cash
      totalCK += ck
      totalQuetThe += quetThe
      totalVIP += vip

      items.push({
        id: `bill_${b.id}`,
        created_at: timeStr,
        gio: formatHHmm(timeStr),
        nguon: 'bill',
        loai: 'thu',
        dien_giai: `Hóa đơn #${b.id} (${b.customer_name || 'Khách vãng lai'})`,
        cash_amount: cash,
        transfer_amount: ck,
        card_amount: quetThe,
        vip_amount: vip,
        running_cash_balance: 0,
        thu_tien_mat: cash,
        chi_tien_mat: 0,
        chuyen_khoan: ck,
        quet_the: quetThe,
        ton_quy: 0,
        ref_id: b.id,
        nguoi_thuc_hien: b.created_by,
      })
    } else if (b.status === 'da_hoan_tien' || b.refund_amount > 0) {
      const refAmt = Number(b.refund_amount || 0)
      if (refAmt > 0) {
        totalChiTM += refAmt
        items.push({
          id: `refund_${b.id}`,
          created_at: b.refunded_at || timeStr,
          gio: formatHHmm(b.refunded_at || timeStr),
          nguon: 'bill_hoan',
          loai: 'chi',
          dien_giai: `Hoàn tiền Bill #${b.id} (${b.refund_reason || 'Hoàn dịch vụ'})`,
          cash_amount: -refAmt,
          transfer_amount: 0,
          card_amount: 0,
          vip_amount: 0,
          running_cash_balance: 0,
          thu_tien_mat: 0,
          chi_tien_mat: refAmt,
          chuyen_khoan: 0,
          quet_the: 0,
          ton_quy: 0,
          ref_id: b.id,
          nguoi_thuc_hien: b.created_by,
        })
      }
    }
  }

  // Process Receipts & Disbursements (phieu_thu_chi)
  for (const p of phieuList) {
    const isCancelled = p.trang_thai === 'da_huy'
    const amt = Number(p.so_tien || 0)

    let nguon: ButToanQuy['nguon'] = p.loai === 'thu' ? 'phieu_thu' : 'phieu_chi'
    if (p.nguon === 'nap_the') nguon = 'nap_the'
    if (p.nguon === 'tra_tip') nguon = 'tra_tip'

    if (!isCancelled) {
      if (p.loai === 'thu') {
        totalThuTM += amt
      } else {
        totalChiTM += amt
      }
    }

    items.push({
      id: `phieu_${p.id}`,
      phieu_id: p.id,
      created_at: p.created_at,
      gio: formatHHmm(p.created_at),
      nguon,
      loai: p.loai as 'thu' | 'chi',
      dien_giai: `${p.danh_muc_ten ? `[${p.danh_muc_ten}] ` : ''}${p.ly_do}${isCancelled ? ' (Đã hủy)' : ''}`,
      cash_amount: isCancelled ? 0 : p.loai === 'thu' ? amt : -amt,
      transfer_amount: 0,
      card_amount: 0,
      vip_amount: 0,
      running_cash_balance: 0,
      thu_tien_mat: (!isCancelled && p.loai === 'thu') ? amt : 0,
      chi_tien_mat: (!isCancelled && p.loai === 'chi') ? amt : 0,
      chuyen_khoan: 0,
      quet_the: 0,
      ton_quy: 0,
      ref_id: p.id,
      is_cancelled: isCancelled,
      danh_muc: p.danh_muc_ten,
      danh_muc_id: p.danh_muc_id,
      danh_muc_ten: p.danh_muc_ten,
      nguoi_thuc_hien: p.nguoi_tao,
      ly_do_huy: p.ly_do_huy,
    })
  }

  // Sort chronologically by created_at
  items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

  // Calculate Running Balance
  let running = tonDau
  for (const item of items) {
    if (item.nguon !== 'ton_dau') {
      running += item.cash_amount
    }
    item.running_cash_balance = running
    item.ton_quy = running
  }

  const tonLyThuyet = tonDau + totalThuTM - totalChiTM

  return {
    ca: {
      id: ca.id,
      ngay: ca.ngay,
      ten_ca: ca.ten_ca,
      nhan_vien_mo_ca: openerName,
      nhan_vien_mo_ca_id: ca.nhan_vien_mo_ca_id,
      nhan_vien_dong_ca: ca.nhan_vien_dong_ca,
      nhan_vien_dong_ca_id: ca.nhan_vien_dong_ca_id,
      ton_dau: tonDau,
      ton_cuoi: Number(ca.ton_cuoi || 0),
      ton_ly_thuyet: tonLyThuyet,
      chenh_lech: Number(ca.chenh_lech || (ca.trang_thai !== 'dang_mo' ? Number(ca.ton_cuoi || 0) - tonLyThuyet : 0)),
      tien_de_lai: Number(ca.tien_de_lai || 0),
      tien_nop_chu: Number(ca.tien_nop_chu || 0),
      trang_thai: ca.trang_thai,
      mo_ca_luc: ca.mo_ca_luc,
      dong_ca_luc: ca.dong_ca_luc,
      ly_do_chenh_lech: ca.ly_do_chenh_lech,
      ly_do_lech_ban_giao: ca.ly_do_lech_ban_giao,
      kiem_dem_json: ca.kiem_dem_json,
      duyet_boi_id: ca.duyet_boi_id,
      duyet_luc: ca.duyet_luc,
      ghi_chu_duyet: ca.ghi_chu_duyet,
    },
    but_toan: items,
    tong_thu_tien_mat: totalThuTM,
    tong_chi_tien_mat: totalChiTM,
    tong_chuyen_khoan: totalCK,
    tong_quet_the: totalQuetThe,
    tong_the_vip: totalVIP,
    so_bill: countBill,
    ton_ly_thuyet: tonLyThuyet,
  }
}

/** Lấy gợi ý tiền tồn đầu ca cho ca mới (= tiền để lại của ca vừa đóng gần nhất) */
export async function getSuggestTonDau(db: Database): Promise<number> {
  const lastClosed = await db.get<{ tien_de_lai: number; ton_cuoi: number }>(
    'SELECT tien_de_lai, ton_cuoi FROM ca_lam_viec WHERE trang_thai != \'dang_mo\' ORDER BY mo_ca_luc DESC LIMIT 1'
  )
  if (!lastClosed) return 617000 // Mặc định 617.000đ theo chuẩn tồn quỹ
  return Number(lastClosed.tien_de_lai || lastClosed.ton_cuoi || 0)
}

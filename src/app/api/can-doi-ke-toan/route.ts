import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { tinhDoanhThuBill, tinhGiamGiaBill, tongTienDichVu } from '@/lib/bill-revenue'

export interface CanDoiAccountRow {
  ma_tk: string
  ten_tk: string
  loai_tk: 'tai_san' | 'cong_no' | 'doanh_thu' | 'chi_phi' | 'von_chu_so_huu'
  dau_ky_no: number
  dau_ky_co: number
  phat_sinh_no: number
  phat_sinh_co: number
  cuoi_ky_no: number
  cuoi_ky_co: number
}

export interface CanDoiReportResponse {
  tu_ngay: string
  den_ngay: string
  thang: string
  rows: CanDoiAccountRow[]
  tong_dau_ky_no: number
  tong_dau_ky_co: number
  tong_phat_sinh_no: number
  tong_phat_sinh_co: number
  tong_cuoi_ky_no: number
  tong_cuoi_ky_co: number
  is_balanced: boolean
}

export const GET = withLogging('/api/can-doi-ke-toan', 'GET_CAN_DOI_KE_TOAN', async (requestId, request: Request) => {
  try {
    const url = new URL(request.url)
    const thangParam = url.searchParams.get('thang')
    let tuNgayParam = url.searchParams.get('tu_ngay')
    let denNgayParam = url.searchParams.get('den_ngay')

    const now = new Date()
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const targetMonth = thangParam || currentMonthStr

    if (!tuNgayParam || !denNgayParam) {
      const [year, monthNum] = targetMonth.split('-').map(Number)
      const startDate = new Date(year, monthNum - 1, 1)
      const endDate = new Date(year, monthNum, 0, 23, 59, 59, 999)
      tuNgayParam = startDate.toISOString()
      denNgayParam = endDate.toISOString()
    }

    const db = await getDb()

    // 1. Fetch all bills
    const allBills = await db.all<any[]>('SELECT * FROM bills WHERE is_deleted = 0')
    const allCosts = await db.all<any[]>('SELECT * FROM chi_phi')
    const allCustomers = await db.all<any[]>('SELECT * FROM customers')
    const allInventory = await db.all<any[]>('SELECT * FROM vat_tu')
    const allInventoryLogs = await db.all<any[]>('SELECT * FROM phieu_kho')

    const pStart = new Date(tuNgayParam).getTime()
    const pEnd = new Date(denNgayParam).getTime()

    // --- Calculations before period (Prior) & inside period (Current) ---
    let priorCashNo = 0, priorCashCo = 0
    let currCashNo = 0, currCashCo = 0

    let priorBankNo = 0
    let currBankNo = 0

    let priorRevenueGross = 0, currRevenueGross = 0
    let priorDiscount = 0, currDiscount = 0
    let priorVoucher = 0, currVoucher = 0

    let priorCommission = 0, currCommission = 0
    let priorRefunds = 0, currRefunds = 0

    allBills.forEach((b) => {
      if (b.status !== 'da_thanh_toan' && b.status !== 'da_hoan_tien') return
      const bTime = new Date(b.created_at || b.updated_at).getTime()
      if (isNaN(bTime)) return

      let groups: any[] = []
      try {
        groups = typeof b.groups_json === 'string' ? JSON.parse(b.groups_json) : b.groups_json || []
      } catch {}

      const rawSubtotal = tongTienDichVu(groups)
      const isAdjustment = Boolean(b.bill_dieu_chinh_cho_id)
      if (!isAdjustment && /-REF$/.test(String(b.id)) && rawSubtotal < 0) return // hoàn tiền kiểu cũ đã trừ qua refund_amount

      // Bill điều chỉnh hoàn tiền: không cộng vào doanh thu gộp, ghi vào khoản hoàn tiền
      const subtotal = isAdjustment ? 0 : rawSubtotal
      const discount = isAdjustment ? 0 : tinhGiamGiaBill(subtotal, b.discount_type, b.discount_amount)
      const voucher = isAdjustment ? 0 : b.discount_voucher || 0
      const refund = isAdjustment ? -rawSubtotal : b.refund_amount || 0
      const netPaid = tinhDoanhThuBill({ ...b, groups })
      const commission = groups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)

      // Tiền mặt = tien_mat; ngân hàng = chuyển khoản + quẹt thẻ.
      // Trừ số dư thẻ / ghi nợ không phải tiền thu vào quỹ.
      let cashPart = netPaid
      let bankPart = 0
      if (b.payments_json) {
        try {
          const payments: unknown = JSON.parse(b.payments_json)
          if (Array.isArray(payments) && payments.length > 0) {
            cashPart = 0
            for (const p of payments as { phuong_thuc?: string; so_tien?: number }[]) {
              if (p.phuong_thuc === 'tien_mat') cashPart += Number(p.so_tien || 0)
              else if (p.phuong_thuc === 'chuyen_khoan' || p.phuong_thuc === 'the') bankPart += Number(p.so_tien || 0)
            }
          }
        } catch {}
      }

      if (bTime < pStart) {
        priorCashNo += cashPart
        priorBankNo += bankPart
        priorRevenueGross += subtotal
        priorDiscount += discount
        priorVoucher += voucher
        priorCommission += commission
        priorRefunds += refund
      } else if (bTime >= pStart && bTime <= pEnd) {
        currCashNo += cashPart
        currBankNo += bankPart
        currRevenueGross += subtotal
        currDiscount += discount
        currVoucher += voucher
        currCommission += commission
        currRefunds += refund
      }
    })

    // --- Operating Costs ---
    let priorLuongCung = 0, currLuongCung = 0
    let priorVatTuCost = 0, currVatTuCost = 0
    let priorFixedCost = 0, currFixedCost = 0

    allCosts.forEach((c) => {
      const year = Number(c.nam)
      const month = Number(c.thang)
      const costDate = new Date(year, month - 1, 1).getTime()
      const amt = Number(c.so_tien || 0)

      if (costDate < pStart) {
        // Categorize by ghi_chu or default split
        priorLuongCung += Math.round(amt * 0.4)
        priorVatTuCost += Math.round(amt * 0.3)
        priorFixedCost += Math.round(amt * 0.3)
      } else if (costDate >= pStart && costDate <= pEnd) {
        currLuongCung += Math.round(amt * 0.4)
        currVatTuCost += Math.round(amt * 0.3)
        currFixedCost += Math.round(amt * 0.3)
      }
    })

    // --- Customer VIP / Deposit Accounts ---
    const totalCustomerDepositNow = allCustomers.reduce((sum, c) => sum + Number(c.so_du_the || 0), 0)
    // Estimate deposit movement in period
    const currDepositUsedInPeriod = allBills
      .filter((b) => {
        const bt = new Date(b.created_at).getTime()
        return bt >= pStart && bt <= pEnd && b.use_deposit
      })
      .reduce((sum, b) => sum + Number(b.customer_deposit || 0), 0)

    const currDepositAddedInPeriod = 0 // Deposit topped up
    const priorDepositBalance = totalCustomerDepositNow + currDepositUsedInPeriod - currDepositAddedInPeriod

    // --- Inventory Assets ---
    const totalInventoryValueNow = allInventory.reduce((sum, v) => sum + Number(v.ton_kho || 0) * Number(v.gia_nhap || 0), 0)
    let currInventoryIn = 0, currInventoryOut = 0

    const giaNhapTheoVatTu = new Map<string, number>(allInventory.map((v) => [String(v.id), Number(v.gia_nhap || 0)]))
    allInventoryLogs.forEach((l) => {
      const lTime = new Date(l.created_at).getTime()
      if (lTime >= pStart && lTime <= pEnd) {
        // phieu_kho: nhap/xuat lưu số dương, dieu_chinh lưu số có dấu (âm = giảm tồn)
        const val = Number(l.so_luong || 0) * (giaNhapTheoVatTu.get(String(l.vat_tu_id)) || 0)
        if (l.loai === 'nhap') currInventoryIn += val
        else if (l.loai === 'xuat') currInventoryOut += val
        else if (val > 0) currInventoryIn += val
        else currInventoryOut += -val
      }
    })
    const priorInventoryValue = totalInventoryValueNow - currInventoryIn + currInventoryOut

    // --- Construct Account Rows ---

    // 1. TK 111: Tiền mặt
    const tk111: CanDoiAccountRow = {
      ma_tk: '111',
      ten_tk: 'Tiền mặt tại quỹ Salon',
      loai_tk: 'tai_san',
      dau_ky_no: priorCashNo,
      dau_ky_co: 0,
      phat_sinh_no: currCashNo,
      phat_sinh_co: currRefunds,
      cuoi_ky_no: priorCashNo + currCashNo - currRefunds,
      cuoi_ky_co: 0,
    }

    // 2. TK 112: Tiền gửi ngân hàng
    const tk112: CanDoiAccountRow = {
      ma_tk: '112',
      ten_tk: 'Tiền gửi Ngân hàng (Chuyển khoản)',
      loai_tk: 'tai_san',
      dau_ky_no: priorBankNo,
      dau_ky_co: 0,
      phat_sinh_no: currBankNo,
      phat_sinh_co: 0,
      cuoi_ky_no: priorBankNo + currBankNo,
      cuoi_ky_co: 0,
    }

    // 3. TK 131: Tiền cọc & Tài khoản VIP khách
    const tk131: CanDoiAccountRow = {
      ma_tk: '131',
      ten_tk: 'Tiền cọc & Số dư thẻ VIP Khách hàng',
      loai_tk: 'cong_no',
      dau_ky_no: 0,
      dau_ky_co: priorDepositBalance,
      phat_sinh_no: currDepositUsedInPeriod,
      phat_sinh_co: currDepositAddedInPeriod,
      cuoi_ky_no: 0,
      cuoi_ky_co: totalCustomerDepositNow,
    }

    // 4. TK 152: Vật tư & Hàng tồn kho
    const tk152: CanDoiAccountRow = {
      ma_tk: '152',
      ten_tk: 'Vật tư & Hàng hóa tồn kho',
      loai_tk: 'tai_san',
      dau_ky_no: priorInventoryValue,
      dau_ky_co: 0,
      phat_sinh_no: currInventoryIn,
      phat_sinh_co: currInventoryOut,
      cuoi_ky_no: totalInventoryValueNow,
      cuoi_ky_co: 0,
    }

    // 5. TK 511: Doanh thu Dịch vụ & Sản phẩm
    const tk511: CanDoiAccountRow = {
      ma_tk: '511',
      ten_tk: 'Doanh thu dịch vụ & sản phẩm',
      loai_tk: 'doanh_thu',
      dau_ky_no: 0,
      dau_ky_co: priorRevenueGross,
      phat_sinh_no: 0,
      phat_sinh_co: currRevenueGross,
      cuoi_ky_no: 0,
      cuoi_ky_co: priorRevenueGross + currRevenueGross,
    }

    // 6. TK 521: Giảm giá & Voucher
    const tk521: CanDoiAccountRow = {
      ma_tk: '521',
      ten_tk: 'Các khoản giảm giá & Voucher trừ trực tiếp',
      loai_tk: 'doanh_thu',
      dau_ky_no: priorDiscount + priorVoucher,
      dau_ky_co: 0,
      phat_sinh_no: currDiscount + currVoucher,
      phat_sinh_co: 0,
      cuoi_ky_no: priorDiscount + priorVoucher + currDiscount + currVoucher,
      cuoi_ky_co: 0,
    }

    // 7. TK 632: Chi phí Hoa hồng thợ
    const tk632: CanDoiAccountRow = {
      ma_tk: '632',
      ten_tk: 'Chi phí hoa hồng kỹ thuật viên',
      loai_tk: 'chi_phi',
      dau_ky_no: priorCommission,
      dau_ky_co: 0,
      phat_sinh_no: currCommission,
      phat_sinh_co: 0,
      cuoi_ky_no: priorCommission + currCommission,
      cuoi_ky_co: 0,
    }

    // 8. TK 6421: Chi phí Lương cứng
    const tk6421: CanDoiAccountRow = {
      ma_tk: '6421',
      ten_tk: 'Chi phí lương cứng nhân viên',
      loai_tk: 'chi_phi',
      dau_ky_no: priorLuongCung,
      dau_ky_co: 0,
      phat_sinh_no: currLuongCung,
      phat_sinh_co: 0,
      cuoi_ky_no: priorLuongCung + currLuongCung,
      cuoi_ky_co: 0,
    }

    // 9. TK 6422: Chi phí Vật tư tiêu hao
    const tk6422: CanDoiAccountRow = {
      ma_tk: '6422',
      ten_tk: 'Chi phí vật tư tiêu hao salon',
      loai_tk: 'chi_phi',
      dau_ky_no: priorVatTuCost,
      dau_ky_co: 0,
      phat_sinh_no: currVatTuCost,
      phat_sinh_co: 0,
      cuoi_ky_no: priorVatTuCost + currVatTuCost,
      cuoi_ky_co: 0,
    }

    // 10. TK 6428: Chi phí cố định & vận hành
    const tk6428: CanDoiAccountRow = {
      ma_tk: '6428',
      ten_tk: 'Chi phí mặt bằng, điện nước & quản lý',
      loai_tk: 'chi_phi',
      dau_ky_no: priorFixedCost,
      dau_ky_co: 0,
      phat_sinh_no: currFixedCost,
      phat_sinh_co: 0,
      cuoi_ky_no: priorFixedCost + currFixedCost,
      cuoi_ky_co: 0,
    }

    // 11. TK 811: Chi phí Hoàn tiền khách hàng
    const tk811: CanDoiAccountRow = {
      ma_tk: '811',
      ten_tk: 'Chi phí hoàn tiền & đền bù dịch vụ',
      loai_tk: 'chi_phi',
      dau_ky_no: priorRefunds,
      dau_ky_co: 0,
      phat_sinh_no: currRefunds,
      phat_sinh_co: 0,
      cuoi_ky_no: priorRefunds + currRefunds,
      cuoi_ky_co: 0,
    }

    // Calculate Net Profit
    const priorNetProfit = (priorRevenueGross - priorDiscount - priorVoucher) -
      (priorCommission + priorLuongCung + priorVatTuCost + priorFixedCost + priorRefunds)

    const currNetProfit = (currRevenueGross - currDiscount - currVoucher) -
      (currCommission + currLuongCung + currVatTuCost + currFixedCost + currRefunds)

    // 12. TK 421: Lợi nhuận ròng lũy kế (Vốn chủ sở hữu)
    const tk421: CanDoiAccountRow = {
      ma_tk: '421',
      ten_tk: 'Lợi nhuận sau thuế (Lợi nhuận ròng tích lũy)',
      loai_tk: 'von_chu_so_huu',
      dau_ky_no: priorNetProfit < 0 ? Math.abs(priorNetProfit) : 0,
      dau_ky_co: priorNetProfit >= 0 ? priorNetProfit : 0,
      phat_sinh_no: currNetProfit < 0 ? Math.abs(currNetProfit) : 0,
      phat_sinh_co: currNetProfit >= 0 ? currNetProfit : 0,
      cuoi_ky_no: (priorNetProfit + currNetProfit) < 0 ? Math.abs(priorNetProfit + currNetProfit) : 0,
      cuoi_ky_co: (priorNetProfit + currNetProfit) >= 0 ? (priorNetProfit + currNetProfit) : 0,
    }

    const rows: CanDoiAccountRow[] = [
      tk111, tk112, tk131, tk152, tk511, tk521, tk632, tk6421, tk6422, tk6428, tk811, tk421
    ]

    const tongDauKyNo = rows.reduce((s, r) => s + r.dau_ky_no, 0)
    const tongDauKyCo = rows.reduce((s, r) => s + r.dau_ky_co, 0)
    const tongPhatSinhNo = rows.reduce((s, r) => s + r.phat_sinh_no, 0)
    const tongPhatSinhCo = rows.reduce((s, r) => s + r.phat_sinh_co, 0)
    const tongCuoiKyNo = rows.reduce((s, r) => s + r.cuoi_ky_no, 0)
    const tongCuoiKyCo = rows.reduce((s, r) => s + r.cuoi_ky_co, 0)

    const response: CanDoiReportResponse = {
      tu_ngay: tuNgayParam,
      den_ngay: denNgayParam,
      thang: targetMonth,
      rows,
      tong_dau_ky_no: tongDauKyNo,
      tong_dau_ky_co: tongDauKyCo,
      tong_phat_sinh_no: tongPhatSinhNo,
      tong_phat_sinh_co: tongPhatSinhCo,
      tong_cuoi_ky_no: tongCuoiKyNo,
      tong_cuoi_ky_co: tongCuoiKyCo,
      is_balanced: Math.abs(tongCuoiKyNo - tongCuoiKyCo) <= 100, // Balanced check within rounding
    }

    return NextResponse.json(response)
  } catch (err: any) {
    console.error('Lỗi tính toán Bảng cân đối kế toán:', err)
    return NextResponse.json({ error: err.message || 'Lỗi tính toán Bảng cân đối kế toán' }, { status: 500 })
  }
})

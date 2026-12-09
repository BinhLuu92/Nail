'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import {
  Tag,
  Plus,
  CheckCircle2,
  XCircle,
  Calendar,
  FileSpreadsheet,
  ChevronRight,
  Gift,
} from 'lucide-react'
import { Voucher } from '@/lib/bill-store'
import { formatVND, parseVND } from '@/lib/format-utils'
import { useVouchersQuery, useSaveVouchersMutation } from '@/hooks/use-queries'
import * as XLSX from 'xlsx'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'

export default function VoucherManagementPage() {
  const { data: serverVouchers, isLoading } = useVouchersQuery()
  const saveVouchersMutation = useSaveVouchersMutation()

  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [newCode, setNewCode] = useState('')
  const [newValue, setNewValue] = useState<number>(50000)
  const [loaiGiamGia, setLoaiGiamGia] = useState<'vnd' | 'phan_tram'>('vnd')
  const [ngayHetHan, setNgayHetHan] = useState('')
  const [donToiThieu, setDonToiThieu] = useState<number>(0)
  const [soLanToiDa, setSoLanToiDa] = useState<number>(1)
  const [moTa, setMoTa] = useState('')

  useEffect(() => {
    if (serverVouchers) {
      setVouchers(serverVouchers)
    }
  }, [serverVouchers])

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  const saveVouchers = (updated: Voucher[]) => {
    setVouchers(updated)
    saveVouchersMutation.mutate(updated)
  }

  const handleAddVoucher = (e: React.FormEvent) => {
    e.preventDefault()

    const formattedCode = newCode.trim().toUpperCase()
    if (!formattedCode) {
      showToast('Vui lòng nhập mã voucher!', 'error')
      return
    }

    if (newValue <= 0) {
      showToast('Giá trị voucher phải lớn hơn 0!', 'error')
      return
    }

    if (loaiGiamGia === 'phan_tram' && (newValue < 1 || newValue > 100)) {
      showToast('Phần trăm giảm giá phải từ 1% đến 100%!', 'error')
      return
    }

    if (vouchers.some((v) => v.ma === formattedCode)) {
      showToast('Mã voucher này đã tồn tại!', 'error')
      return
    }

    const newVoucher: Voucher & any = {
      ma: formattedCode,
      gia_tri: Math.round(newValue),
      loai_giam_gia: loaiGiamGia,
      ngay_phat_hanh: new Date().toISOString().split('T')[0],
      ngay_het_han: ngayHetHan ? new Date(ngayHetHan).toISOString() : null,
      don_toi_thieu: donToiThieu,
      so_lan_toi_da: soLanToiDa,
      so_lan_da_dung: 0,
      mo_ta: moTa.trim() || undefined,
      ngay_su_dung: null,
      bill_id: null,
    }

    const updated = [newVoucher, ...vouchers]
    saveVouchers(updated)

    setNewCode('')
    setNewValue(50000)
    setNgayHetHan('')
    setDonToiThieu(0)
    setSoLanToiDa(1)
    setMoTa('')
    showToast(`Đã tạo thành công voucher ${formattedCode}!`)
  }

  const handleDeleteVoucher = async (code: string) => {
    if (
      await confirmDialog({
        title: 'Xóa voucher?',
        subject: code,
        description: 'sẽ không dùng được nữa.',
        confirmLabel: 'Xóa voucher',
      })
    ) {
      const updated = vouchers.filter((v) => v.ma !== code)
      saveVouchers(updated)
      showToast(`Đã xóa voucher ${code}.`)
    }
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const fileExtension = file.name.split('.').pop()?.toLowerCase()

    try {
      let importedVouchers: { ma: string; gia_tri: number }[] = []

      if (fileExtension === 'txt') {
        const text = await file.text()
        const lines = text.split('\n')

        lines.forEach((line) => {
          const cleanLine = line.trim()
          if (!cleanLine) return

          const parts = cleanLine.split(',')
          const ma = parts[0].trim().toUpperCase()
          if (!ma) return

          let gia_tri = newValue
          if (parts[1]) {
            const parsedVal = parseInt(parts[1].trim().replace(/\D/g, ''), 10)
            if (!isNaN(parsedVal) && parsedVal > 0) {
              gia_tri = parsedVal
            }
          }

          importedVouchers.push({ ma, gia_tri })
        })
      } else if (fileExtension === 'xlsx' || fileExtension === 'xls' || fileExtension === 'csv') {
        const data = await file.arrayBuffer()
        const workbook = XLSX.read(data, { type: 'array' })
        const firstSheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[firstSheetName]

        const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 })

        rows.forEach((row) => {
          if (!row || row.length === 0) return

          const maVal = row[0]
          if (maVal === undefined || maVal === null) return

          const ma = maVal.toString().trim().toUpperCase()
          if (!ma || ma === 'MÃ VOUCHER' || ma === 'MA VOUCHER' || ma === 'CODE' || ma === 'MÃ' || ma === 'MA') return

          let gia_tri = newValue
          const giaTriVal = row[1]
          if (giaTriVal !== undefined && giaTriVal !== null) {
            const parsedVal = parseInt(giaTriVal.toString().replace(/\D/g, ''), 10)
            if (!isNaN(parsedVal) && parsedVal > 0) {
              gia_tri = parsedVal
            }
          }

          importedVouchers.push({ ma, gia_tri })
        })
      } else {
        showToast('Định dạng file không hỗ trợ!', 'error')
        return
      }

      if (importedVouchers.length === 0) {
        showToast('Không tìm thấy voucher hợp lệ trong file!', 'error')
        return
      }

      let addedCount = 0
      let duplicateCount = 0
      const updatedVouchers = [...vouchers]

      importedVouchers.forEach((item) => {
        if (updatedVouchers.some((v) => v.ma === item.ma)) {
          duplicateCount++
        } else {
          updatedVouchers.unshift({
            ma: item.ma,
            gia_tri: item.gia_tri,
            ngay_phat_hanh: new Date().toISOString().split('T')[0],
            ngay_su_dung: null,
            bill_id: null,
          })
          addedCount++
        }
      })

      if (addedCount > 0) {
        saveVouchers(updatedVouchers)
        showToast(
          `Đã import thành công ${addedCount} voucher!${duplicateCount > 0 ? ` (Bỏ qua ${duplicateCount} mã trùng)` : ''}`
        )
      } else {
        showToast(`Không có voucher mới nào được thêm (Trùng ${duplicateCount} mã)`, 'error')
      }
    } catch (error) {
      console.error(error)
      showToast('Lỗi khi đọc file. Vui lòng kiểm tra lại!', 'error')
    }

    e.target.value = ''
  }

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục voucher..." minHeight="min-h-[400px]" />
  }

  const activeVouchersCount = vouchers.filter((v: any) => {
    const isExpired = v.ngay_het_han ? new Date(v.ngay_het_han).getTime() < Date.now() : false
    const isUsedUp = (v.so_lan_da_dung || 0) >= (v.so_lan_toi_da || 1)
    return !isExpired && !isUsedUp
  }).length

  const expiredVouchersCount = vouchers.length - activeVouchersCount

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header with Breadcrumb */}
      <div className="ts-card p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-page-header">
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="ts-breadcrumb">
                <li>
                  <Link href="/danh-muc">Danh mục</Link>
                </li>
                <li className="ts-breadcrumb__sep">
                  <ChevronRight />
                </li>
                <li aria-current="page">Voucher</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">Quản Lý Voucher</h1>
            <p className="ts-page-header__meta">
              Tạo và theo dõi lịch sử áp dụng voucher ưu đãi (% hoặc VND) cho khách hàng làm đẹp.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <label
              title="Nhập danh sách mã voucher từ file Excel hoặc TXT"
              className="ts-btn ts-btn--secondary cursor-pointer"
            >
              <FileSpreadsheet />
              <span>Import Voucher</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 2. Main Grid: Form Left, Table Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Form Create Voucher */}
        <div className="lg:col-span-1 ts-card border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-base font-bold text-[var(--ink)] flex items-center gap-2">
              <Gift className="w-4 h-4 text-[var(--primary)]" />
              <span>Phát Hành Voucher Mới</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Cài đặt mã giảm, mệnh giá và điều kiện áp dụng
            </p>
          </div>

          <form onSubmit={handleAddVoucher} className="space-y-4 text-xs">
            <div className="ts-field">
              <label htmlFor="voucher_code" className="ts-field__label">
                Mã Voucher <span className="text-[var(--danger)]">*</span>
              </label>
              <input
                id="voucher_code"
                type="text"
                placeholder="Ví dụ: NOEL2026, SERUMGLOW"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="ts-input uppercase font-bold tracking-wider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="ts-field">
                <label className="ts-field__label">Loại Giảm Giá</label>
                <select
                  value={loaiGiamGia}
                  onChange={(e) => setLoaiGiamGia(e.target.value as 'vnd' | 'phan_tram')}
                  className="ts-input"
                >
                  <option value="vnd">VND (Số tiền)</option>
                  <option value="phan_tram">Phần trăm (%)</option>
                </select>
              </div>

              <div className="ts-field">
                <label htmlFor="voucher_value" className="ts-field__label">
                  {loaiGiamGia === 'phan_tram' ? 'Tỷ Lệ %' : 'Mệnh Giá (VND)'}
                </label>
                {loaiGiamGia === 'phan_tram' ? (
                  <input
                    id="voucher_value"
                    type="number"
                    min="1"
                    max="100"
                    placeholder="20"
                    value={newValue || ''}
                    onChange={(e) => setNewValue(parseInt(e.target.value, 10) || 0)}
                    className="ts-input ts-num font-bold"
                  />
                ) : (
                  <input
                    id="voucher_value"
                    type="text"
                    placeholder="50.000"
                    value={formatVND(newValue)}
                    onChange={(e) => setNewValue(parseVND(e.target.value))}
                    className="ts-input ts-num font-bold"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="ts-field">
                <label className="ts-field__label">Đơn Tối Thiểu (VND)</label>
                <input
                  type="text"
                  placeholder="0 đ"
                  value={formatVND(donToiThieu)}
                  onChange={(e) => setDonToiThieu(parseVND(e.target.value))}
                  className="ts-input ts-num"
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Lượt Dùng Tối Đa</label>
                <input
                  type="number"
                  min="1"
                  value={soLanToiDa}
                  onChange={(e) => setSoLanToiDa(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="ts-input ts-num"
                />
              </div>
            </div>

            <div className="ts-field">
              <label className="ts-field__label">Ngày Hết Hạn (Tùy chọn)</label>
              <input
                type="date"
                value={ngayHetHan}
                onChange={(e) => setNgayHetHan(e.target.value)}
                className="ts-input"
              />
            </div>

            <div className="ts-field">
              <label className="ts-field__label">Mô Tả Chương Trình</label>
              <input
                type="text"
                placeholder="Áp dụng cho khách hàng VIP..."
                value={moTa}
                onChange={(e) => setMoTa(e.target.value)}
                className="ts-input"
              />
            </div>

            <button
              type="submit"
              className="ts-btn ts-btn--primary w-full"
            >
              <Plus />
              <span>Tạo & Kích Hoạt Voucher</span>
            </button>
          </form>
        </div>

        {/* Right Column: Vouchers Table */}
        <div className="lg:col-span-2 ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="ts-table-card__head">
            <div>
              <h2 className="ts-table-card__title">Danh Sách Voucher Đã Phát Hành</h2>
              <p className="ts-table-card__desc">
                Quản lý trạng thái khả dụng và số lần áp dụng trên bill
              </p>
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              Tổng số <strong>{vouchers.length}</strong> voucher
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="ts-table">
              <thead>
                <tr>
                  <th>Mã Voucher</th>
                  <th>Loại</th>
                  <th className="is-num">Mệnh Giá</th>
                  <th>Hết Hạn</th>
                  <th>Trạng Thái</th>
                  <th className="text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v: any) => {
                  const isPercent = v.loai_giam_gia === 'phan_tram'
                  const isExpired = v.ngay_het_han ? new Date(v.ngay_het_han).getTime() < Date.now() : false
                  const isUsedUp = (v.so_lan_da_dung || 0) >= (v.so_lan_toi_da || 1)

                  return (
                    <tr key={v.ma}>
                      <td>
                        <span className="font-bold text-[var(--ink)] tracking-wider">
                          {v.ma}
                        </span>
                      </td>
                      <td>
                        <span className="ts-badge ts-badge--neutral text-[11px]">
                          {isPercent ? 'Phần trăm (%)' : 'Số tiền (VND)'}
                        </span>
                      </td>
                      <td className="is-num font-bold text-[var(--success-text)]">
                        {isPercent ? `${v.gia_tri}%` : `${formatVND(v.gia_tri)} đ`}
                      </td>
                      <td className="text-xs text-[var(--ink-secondary)]">
                        {v.ngay_het_han ? (
                          <span className={`inline-flex items-center gap-1 ${isExpired ? 'text-[var(--danger)] font-semibold' : ''}`}>
                            <Calendar className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                            <span>{new Date(v.ngay_het_han).toLocaleDateString('vi-VN')}</span>
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">Không hạn</span>
                        )}
                      </td>
                      <td>
                        {isExpired ? (
                          <span className="ts-badge ts-badge--danger text-[11px]">
                            Đã hết hạn
                          </span>
                        ) : isUsedUp ? (
                          <span className="ts-badge ts-badge--neutral text-[11px]">
                            Hết lượt ({v.so_lan_da_dung}/{v.so_lan_toi_da})
                          </span>
                        ) : (
                          <span className="ts-badge ts-badge--success text-[11px]">
                            Khả dụng ({v.so_lan_da_dung || 0}/{v.so_lan_toi_da || 1})
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <button
                          onClick={() => handleDeleteVoucher(v.ma)}
                          className="ts-btn ts-btn--danger ts-btn--sm"
                          aria-label="Xóa voucher"
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  )
                })}

                {vouchers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="ts-table__empty">
                      Chưa có voucher nào được phát hành. Điền form bên trái hoặc bấm &quot;Import Voucher&quot; để tạo mới.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

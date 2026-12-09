'use client'

import { useState, useEffect } from 'react'
import { ShieldAlert, Search, Filter, RefreshCw, Terminal, CheckCircle, Info, Calendar } from 'lucide-react'
import { getStoredSystemLogs, getStoredStaff, loadSystemLogs, SystemLog, NhanVien } from '@/lib/bill-store'

export default function AdminLogPage() {
  const [logs, setLogs] = useState<SystemLog[]>([])
  const [staffList, setStaffList] = useState<NhanVien[]>([])
  const [filterAction, setFilterAction] = useState<string>('ALL')
  const [filterStaff, setFilterStaff] = useState<string>('ALL')
  const [filterDate, setFilterDate] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null)

  const syncData = () => {
    setLogs(getStoredSystemLogs())
    setStaffList(getStoredStaff())
    // Tải bản mới nhất từ bảng nhat_ky_hoat_dong (SQLite)
    void loadSystemLogs()
  }

  useEffect(() => {
    syncData()

    const handleLogsUpdate = () => setLogs(getStoredSystemLogs())
    const handleStaffUpdate = () => setStaffList(getStoredStaff())

    window.addEventListener('storage_system_logs_updated', handleLogsUpdate)
    window.addEventListener('storage_staff_updated', handleStaffUpdate)

    return () => {
      window.removeEventListener('storage_system_logs_updated', handleLogsUpdate)
      window.removeEventListener('storage_staff_updated', handleStaffUpdate)
    }
  }, [])

  const filteredLogs = logs.filter((log) => {
    // Action filter
    const matchesAction = filterAction === 'ALL' || log.action === filterAction
    
    // Staff filter
    const matchesStaff = filterStaff === 'ALL' || log.nguoi_thuc_hien === filterStaff
    
    // Date filter
    const matchesDate = !filterDate || log.created_at.split('T')[0] === filterDate

    // Search query
    const matchesSearch =
      log.mo_ta.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.nguoi_thuc_hien.toLowerCase().includes(searchQuery.toLowerCase())

    return matchesAction && matchesStaff && matchesDate && matchesSearch
  })

  // Action labels
  const ACTIONS_LIST = [
    { value: 'TAO_BILL', label: 'Tạo Hóa Đơn' },
    { value: 'SUA_BILL', label: 'Sửa Hóa Đơn' },
    { value: 'XOA_BILL', label: 'Xóa Hóa Đơn' },
    { value: 'KHOI_PHUC_BILL', label: 'Khôi Phục Hóa Đơn' },
    { value: 'MO_CA', label: 'Mở Ca Làm Việc' },
    { value: 'KET_CA', label: 'Kết Ca Làm Việc' },
    { value: 'NAP_THE', label: 'Nạp Tiền Thẻ VIP' },
    { value: 'SUA_QUYEN', label: 'Sửa Đổi Phân Quyền' },
    { value: 'SUA_NANG_LUC', label: 'Sửa Đổi Năng Lực' },
    { value: 'TAO_TAI_KHOAN', label: 'Tạo Tài Khoản' },
    { value: 'XOA_TAI_KHOAN', label: 'Xóa Tài Khoản' },
  ]

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-brand-gold mb-1">
            <ShieldAlert className="w-4 h-4 text-brand-gold" />
            <span className="text-xs uppercase font-bold tracking-wider font-mono">THS-017 • NHẬT KÝ HỆ THỐNG</span>
          </div>
          <h2 className="text-xl font-semibold text-foreground font-beauty">
            Nhật Ký Hoạt Động (System Logs)
          </h2>
          <p className="text-xs sm:text-sm text-muted font-medium mt-1">
            Xem lịch sử thao tác, tạo/sửa đổi hóa đơn, sổ quỹ, nạp thẻ và tài khoản người dùng trên hệ thống.
          </p>
        </div>
        <button
          onClick={syncData}
          className="flex items-center space-x-2 fresh-btn-secondary px-4 py-2.5 text-xs font-bold self-start transition-all cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 text-brand-gold" />
          <span>Làm Mới Log</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="glass-panel p-4 flex flex-wrap gap-3 items-center">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted" />
          <input
            type="text"
            placeholder="Tìm theo mô tả, hành động, người thực hiện..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-page border border-line rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder-[var(--text-muted)] focus:outline-none focus:border-brand-gold"
          />
        </div>

        {/* Action filter */}
        <div className="flex items-center space-x-1.5 text-xs">
          <Filter className="w-3.5 h-3.5 text-muted" />
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="bg-page border border-line text-xs font-semibold text-foreground rounded-xl px-2.5 py-2 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả Hành Động</option>
            {ACTIONS_LIST.map((act) => (
              <option key={act.value} value={act.value}>{act.label}</option>
            ))}
          </select>
        </div>

        {/* Staff filter */}
        <div className="flex items-center space-x-1.5 text-xs">
          <Users className="w-3.5 h-3.5 text-muted" />
          <select
            value={filterStaff}
            onChange={(e) => setFilterStaff(e.target.value)}
            className="bg-page border border-line text-xs font-semibold text-foreground rounded-xl px-2.5 py-2 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả Người Thực Hiện</option>
            {staffList.map((st) => (
              <option key={st.id} value={st.ho_ten}>{st.ho_ten}</option>
            ))}
            <option value="admin">Quản trị viên (admin)</option>
          </select>
        </div>

        {/* Date filter */}
        <div className="flex items-center space-x-1.5 text-xs">
          <Calendar className="w-3.5 h-3.5 text-muted" />
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="bg-page border border-line text-xs font-semibold text-foreground rounded-xl px-2.5 py-1.5 focus:outline-none cursor-pointer"
          />
        </div>

        {filterDate && (
          <button
            onClick={() => setFilterDate('')}
            className="text-xs text-brand-gold-hover font-bold hover:underline cursor-pointer"
          >
            Xóa ngày
          </button>
        )}
      </div>

      {/* Log Stream Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page text-muted border-b border-line uppercase font-mono text-[11px]">
              <tr>
                <th className="p-4 w-44">Thời Gian</th>
                <th className="p-4 w-40">Người Thực Hiện</th>
                <th className="p-4 w-28">Vai Trò</th>
                <th className="p-4 w-32">Hành Động</th>
                <th className="p-4">Nội Dung Mô Tả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)] font-mono bg-surface">
              {filteredLogs.map((log) => {
                const isExpanded = expandedLogId === log.id
                
                // Color badge for actions
                let actionBadgeColor = 'bg-page border-line text-foreground/80'
                if (log.action.includes('TAO')) actionBadgeColor = 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold'
                else if (log.action.includes('XOA')) actionBadgeColor = 'bg-rose-50 border-rose-200 text-rose-700 font-bold'
                else if (log.action.includes('MO_CA') || log.action.includes('KET_CA')) actionBadgeColor = 'bg-amber-50 border-amber-200 text-amber-700 font-bold'
                else if (log.action.includes('SUA')) actionBadgeColor = 'bg-sky-50 border-sky-200 text-sky-700 font-bold'
                else if (log.action.includes('NAP_THE')) actionBadgeColor = 'bg-purple-50 border-purple-200 text-purple-700 font-bold'

                return (
                  <tr
                    key={log.id}
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="hover:bg-rose-50/40 cursor-pointer transition-colors"
                  >
                    <td className="p-4 text-muted whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td className="p-4 text-foreground font-bold">{log.nguoi_thuc_hien}</td>
                    <td className="p-4 whitespace-nowrap">
                      {log.vai_tro === 'chu_tiem' ? (
                        <span className="text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 font-bold">Chủ Tiệm</span>
                      ) : log.vai_tro === 'le_tan' ? (
                        <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200 font-bold">Lễ Tân</span>
                      ) : (
                        <span className="text-[10px] bg-sky-50 text-sky-700 px-2 py-0.5 rounded border border-sky-200 font-bold">Nhân viên</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex px-2 py-0.5 rounded border text-[10px] uppercase font-mono ${actionBadgeColor}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="p-4 text-foreground font-sans">{log.mo_ta}</td>
                  </tr>
                )
              })}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted italic font-sans">
                    Không tìm thấy bản ghi nhật ký hoạt động nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* JSON Viewer Modal / Expanded Details */}
        {expandedLogId && (
          <div className="p-4 bg-slate-900 border-t border-line font-mono text-xs text-white">
            <div className="flex items-center justify-between mb-2">
              <span className="text-emerald-400 font-bold flex items-center space-x-1.5">
                <Terminal className="w-4 h-4" />
                <span>Raw JSON Log Payload</span>
              </span>
              <button
                onClick={() => setExpandedLogId(null)}
                className="text-xs text-muted hover:text-zinc-200 cursor-pointer"
              >
                [Đóng]
              </button>
            </div>
            <pre className="bg-slate-950 p-4 rounded-xl text-emerald-300 overflow-x-auto">
              {JSON.stringify(
                logs.find((l) => l.id === expandedLogId),
                null,
                2
              )}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
import { Users } from 'lucide-react'

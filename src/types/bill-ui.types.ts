import { LineItem } from '@/lib/bill-store'

export interface StaffColor {
  bg: string
  text: string
  border: string
  lightBg: string
}

export const STAFF_COLORS: StaffColor[] = [
  { bg: 'bg-rose-500', text: 'text-rose-500', border: 'border-rose-400', lightBg: 'bg-rose-50 dark:bg-rose-950/40' },
  { bg: 'bg-purple-500', text: 'text-purple-500', border: 'border-purple-400', lightBg: 'bg-purple-50 dark:bg-purple-950/40' },
  { bg: 'bg-blue-500', text: 'text-blue-500', border: 'border-blue-400', lightBg: 'bg-blue-50 dark:bg-blue-950/40' },
  { bg: 'bg-amber-500', text: 'text-amber-500', border: 'border-amber-400', lightBg: 'bg-amber-50 dark:bg-amber-950/40' },
  { bg: 'bg-emerald-500', text: 'text-emerald-500', border: 'border-emerald-400', lightBg: 'bg-emerald-50 dark:bg-emerald-950/40' },
  { bg: 'bg-cyan-500', text: 'text-cyan-500', border: 'border-cyan-400', lightBg: 'bg-cyan-50 dark:bg-cyan-950/40' },
  { bg: 'bg-pink-500', text: 'text-pink-500', border: 'border-pink-400', lightBg: 'bg-pink-50 dark:bg-pink-950/40' },
  { bg: 'bg-indigo-500', text: 'text-indigo-500', border: 'border-indigo-400', lightBg: 'bg-indigo-50 dark:bg-indigo-950/40' },
]

export function getStaffColor(staffId?: string, staffName?: string): StaffColor {
  let hash = 0
  const str = (staffId || '') + (staffName || 'nv')
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % STAFF_COLORS.length
  return STAFF_COLORS[index]
}

export interface FlatServiceItem {
  groupId: string
  itemId: string
  nhan_vien_id: string
  nhan_vien_name: string
  nhan_vien_color: StaffColor
  dich_vu_id: string
  ten_dich_vu: string
  gia_thuc_thu: number
  gia_niem_yet: number
  so_luong: number
  is_done?: boolean
  completed_at?: string
  duration_minutes?: number
  nhom_dich_vu_id?: string
  ten_nhom_dv?: string
  giam_gia_phan_tram?: number
}

export interface StaffGroupBreakdownItem {
  groupId: string
  groupName: string
  itemsCount: number
  subtotal: number
  commission?: number
}

export interface StaffBreakdownItem {
  staffId: string
  staffFullName: string
  staffShortName: string
  color: StaffColor
  itemsCount: number
  services: LineItem[]
  subtotal: number
  commission: number
  groupBreakdown?: StaffGroupBreakdownItem[]
}

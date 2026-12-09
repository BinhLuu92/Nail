export type WorkShiftKey = 'sang' | 'chieu' | 'ca_dai'
export type ScheduleShiftKey = WorkShiftKey | 'nghi'

export interface ShiftSpec {
  key: ScheduleShiftKey
  label: string
  shortLabel: string
  emoji: string
  start: string
  end: string
  rangeText: string
}

export const WORK_SHIFT_CONFIG: Record<ScheduleShiftKey, ShiftSpec> = {
  sang: {
    key: 'sang',
    label: 'Ca Sáng',
    shortLabel: 'Ca Sáng',
    emoji: '☀️',
    start: '08:30',
    end: '12:30',
    rangeText: '08:30 - 12:30',
  },
  chieu: {
    key: 'chieu',
    label: 'Ca Chiều',
    shortLabel: 'Ca Chiều',
    emoji: '🌤️',
    start: '13:00',
    end: '17:30',
    rangeText: '13:00 - 17:30',
  },
  ca_dai: {
    key: 'ca_dai',
    label: 'Cả Ngày',
    shortLabel: 'Cả Ngày',
    emoji: '⏰',
    start: '08:30',
    end: '17:30',
    rangeText: '08:30 - 17:30',
  },
  nghi: {
    key: 'nghi',
    label: 'Nghỉ',
    shortLabel: 'Nghỉ',
    emoji: '🛌',
    start: '00:00',
    end: '00:00',
    rangeText: 'Nghỉ phép / Không phân ca',
  },
}

export const WORK_SHIFT_SELECTABLE_KEYS: readonly WorkShiftKey[] = ['sang', 'chieu', 'ca_dai']

/** Gợi ý ca làm việc mặc định theo giờ địa phương hiện tại */
export function getDefaultWorkShift(now: Date = new Date()): WorkShiftKey {
  const nowHour = now.getHours()
  const nowMin = now.getMinutes()
  return nowHour < 12 || (nowHour === 12 && nowMin <= 30) ? 'sang' : 'chieu'
}

/** Chuỗi ngày YYYY-MM-DD theo múi giờ địa phương (tránh lệch ngày UTC trước 07:00 sáng VN) */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

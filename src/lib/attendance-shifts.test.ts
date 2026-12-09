import { describe, expect, it } from 'vitest'
import {
  WORK_SHIFT_CONFIG,
  WORK_SHIFT_SELECTABLE_KEYS,
  getDefaultWorkShift,
  getLocalDateString,
} from './attendance-shifts'

describe('attendance-shifts consistency helpers', () => {
  it('defines consistent shift start/end times and labels', () => {
    expect(WORK_SHIFT_SELECTABLE_KEYS).toEqual(['sang', 'chieu', 'ca_dai'])
    expect(WORK_SHIFT_CONFIG.sang.rangeText).toBe('08:30 - 12:30')
    expect(WORK_SHIFT_CONFIG.chieu.rangeText).toBe('13:00 - 17:30')
    expect(WORK_SHIFT_CONFIG.ca_dai.rangeText).toBe('08:30 - 17:30')
  })

  it('suggests morning shift until 12:30 and afternoon shift after 12:30', () => {
    expect(getDefaultWorkShift(new Date(2026, 11, 3, 8, 30))).toBe('sang')
    expect(getDefaultWorkShift(new Date(2026, 11, 3, 12, 30))).toBe('sang')
    expect(getDefaultWorkShift(new Date(2026, 11, 3, 12, 31))).toBe('chieu')
    expect(getDefaultWorkShift(new Date(2026, 11, 3, 14, 0))).toBe('chieu')
  })

  it('formats local date as YYYY-MM-DD without UTC day shift', () => {
    const earlyMorningLocal = new Date(2026, 11, 3, 0, 15, 0)
    expect(getLocalDateString(earlyMorningLocal)).toBe('2026-12-03')
  })
})

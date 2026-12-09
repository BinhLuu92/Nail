import { describe, it, expect } from 'vitest'

// Helper for THS-093 Discrepancy Calculation
function calculateAuditDiscrepancy(tonLyThuyet: number, tonThucTe: number) {
  return tonThucTe - tonLyThuyet
}

// Helper for THS-100 Dynamic Late Detection
function isCheckInLate(checkInTimeStr: string, limitTimeStr: string = '08:30'): boolean {
  const [inH, inM] = checkInTimeStr.split(':').map(Number)
  const [limH, limM] = limitTimeStr.split(':').map(Number)
  const checkInMinutes = inH * 60 + inM
  const limitMinutes = limH * 60 + limM
  return checkInMinutes > limitMinutes
}

// Helper for THS-102 Shift Swap Logic
function swapShifts(shift1: string, shift2: string): [string, string] {
  return [shift2, shift1]
}

describe('P1 Features Unit Tests', () => {
  describe('THS-093: Inventory Audit Calculation', () => {
    it('should calculate zero discrepancy when actual count equals system count', () => {
      expect(calculateAuditDiscrepancy(10, 10)).toBe(0)
    })

    it('should calculate positive discrepancy when actual count is higher (surplus)', () => {
      expect(calculateAuditDiscrepancy(10, 12)).toBe(2)
    })

    it('should calculate negative discrepancy when actual count is lower (shortage)', () => {
      expect(calculateAuditDiscrepancy(10, 7)).toBe(-3)
    })
  })

  describe('THS-100: Dynamic Shift Late Detection', () => {
    it('should mark check-in on time for morning shift at 08:25', () => {
      expect(isCheckInLate('08:25', '08:30')).toBe(false)
    })

    it('should mark check-in late for morning shift at 08:35', () => {
      expect(isCheckInLate('08:35', '08:30')).toBe(true)
    })

    it('should mark check-in on time for afternoon shift (13:00) when checking in at 12:55', () => {
      expect(isCheckInLate('12:55', '13:00')).toBe(false)
    })

    it('should mark check-in late for afternoon shift (13:00) when checking in at 13:10', () => {
      expect(isCheckInLate('13:10', '13:00')).toBe(true)
    })
  })

  describe('THS-102: Shift Swap Logic', () => {
    it('should correctly swap shifts between two staff members', () => {
      const [newShiftStaff1, newShiftStaff2] = swapShifts('sang', 'chieu')
      expect(newShiftStaff1).toBe('chieu')
      expect(newShiftStaff2).toBe('sang')
    })
  })
})

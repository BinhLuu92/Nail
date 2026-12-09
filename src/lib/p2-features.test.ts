import { describe, it, expect } from 'vitest'

// Helper for THS-022 Customer Classification
function classifyCustomerForMonth(
  firstBillDateStr: string,
  hasBillInTargetMonth: boolean,
  targetMonthStr: string
): 'moi' | 'quay_lai' | 'none' {
  if (!hasBillInTargetMonth) return 'none'
  const firstMonth = firstBillDateStr.substring(0, 7)
  return firstMonth === targetMonthStr ? 'moi' : 'quay_lai'
}

// Helper for THS-063 Bank Statement Auto Match
function isBankTransactionMatch(
  bankAmount: number,
  billTransferAmount: number,
  bankDateIso: string,
  billDateIso: string
): boolean {
  if (bankAmount !== billTransferAmount) return false
  const d1 = new Date(bankDateIso).getTime()
  const d2 = new Date(billDateIso).getTime()
  const dayDiff = Math.abs(d1 - d2) / (1000 * 60 * 60 * 24)
  return dayDiff <= 1.5
}

// Helper for THS-103 Checkout Warning
function getCheckoutWarningStatus(
  checkOutTimeIso: string,
  lastBillTimeIso: string
): 'early' | 'late' | 'normal' {
  const coTime = new Date(checkOutTimeIso).getTime()
  const billTime = new Date(lastBillTimeIso).getTime()
  const diffMinutes = (coTime - billTime) / (1000 * 60)

  if (diffMinutes < -30) return 'early'
  if (diffMinutes > 120) return 'late'
  return 'normal'
}

describe('P2 Missing Features Unit Tests', () => {
  describe('THS-022: New vs Returning Customer Classification', () => {
    it('should classify customer as new when first bill is in target month', () => {
      expect(classifyCustomerForMonth('2026-08-10T10:00:00Z', true, '2026-08')).toBe('moi')
    })

    it('should classify customer as returning when first bill was in earlier month', () => {
      expect(classifyCustomerForMonth('2026-06-15T10:00:00Z', true, '2026-08')).toBe('quay_lai')
    })

    it('should return none when customer has no bills in target month', () => {
      expect(classifyCustomerForMonth('2026-06-15T10:00:00Z', false, '2026-08')).toBe('none')
    })
  })

  describe('THS-063: Bank Statement Auto Match Logic', () => {
    it('should match when amounts equal and dates are within 1.5 days', () => {
      expect(
        isBankTransactionMatch(500000, 500000, '2026-08-20', '2026-08-20T14:30:00Z')
      ).toBe(true)
    })

    it('should not match when amounts differ', () => {
      expect(
        isBankTransactionMatch(500000, 450000, '2026-08-20', '2026-08-20T14:30:00Z')
      ).toBe(false)
    })

    it('should not match when dates are more than 1.5 days apart', () => {
      expect(
        isBankTransactionMatch(500000, 500000, '2026-08-20', '2026-08-25T14:30:00Z')
      ).toBe(false)
    })
  })

  describe('THS-103: Checkout vs Last Bill Warning', () => {
    it('should trigger early warning when checkout is >30m before last bill', () => {
      expect(
        getCheckoutWarningStatus('2026-08-22T16:00:00Z', '2026-08-22T16:45:00Z')
      ).toBe('early')
    })

    it('should trigger late warning when checkout is >2h after last bill', () => {
      expect(
        getCheckoutWarningStatus('2026-08-22T20:30:00Z', '2026-08-22T17:00:00Z')
      ).toBe('late')
    })

    it('should be normal when checkout is within reasonable window after last bill', () => {
      expect(
        getCheckoutWarningStatus('2026-08-22T17:30:00Z', '2026-08-22T17:00:00Z')
      ).toBe('normal')
    })
  })
})

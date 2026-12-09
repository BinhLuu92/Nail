/**
 * THS-032: Giảm giá cấp bill và phân bổ ngược về từng bill_nhom theo tỷ trọng tong_phu.
 * Chênh lệch làm tròn dồn vào nhóm có tổng phụ lớn nhất.
 */

export interface GroupForAllocation {
  id: string
  tong_phu: number // VND integer
}

export interface AllocatedGroupResult extends GroupForAllocation {
  giam_gia_phan_bo: number // VND integer
  tong_phu_sau_giam: number // VND integer
}

export function allocateBillDiscount(
  groups: GroupForAllocation[],
  totalDiscount: number
): AllocatedGroupResult[] {
  if (!groups || groups.length === 0) return []
  if (totalDiscount <= 0) {
    return groups.map((g) => ({
      ...g,
      giam_gia_phan_bo: 0,
      tong_phu_sau_giam: g.tong_phu,
    }))
  }

  const grandTotal = groups.reduce((acc, g) => acc + g.tong_phu, 0)
  if (grandTotal === 0) {
    return groups.map((g) => ({
      ...g,
      giam_gia_phan_bo: 0,
      tong_phu_sau_giam: 0,
    }))
  }

  // 1. Proportional initial allocation with rounding
  let allocatedSum = 0
  const results: AllocatedGroupResult[] = groups.map((g) => {
    const ratio = g.tong_phu / grandTotal
    const allocated = Math.round(ratio * totalDiscount)
    allocatedSum += allocated
    return {
      ...g,
      giam_gia_phan_bo: allocated,
      tong_phu_sau_giam: Math.max(0, g.tong_phu - allocated),
    }
  })

  // 2. Calculate rounding difference
  const difference = totalDiscount - allocatedSum

  if (difference !== 0) {
    // Find index of group with largest tong_phu
    let maxIdx = 0
    for (let i = 1; i < results.length; i++) {
      if (results[i].tong_phu > results[maxIdx].tong_phu) {
        maxIdx = i
      }
    }

    // Add remainder difference to largest group
    results[maxIdx].giam_gia_phan_bo += difference
    results[maxIdx].tong_phu_sau_giam = Math.max(
      0,
      results[maxIdx].tong_phu - results[maxIdx].giam_gia_phan_bo
    )
  }

  return results
}

export function normalizePhone(raw: string): string {
  let cleaned = raw.replace(/[\s\-().]/g, '')

  if (cleaned.startsWith('+84')) cleaned = '0' + cleaned.slice(3)
  if (cleaned.startsWith('84') && cleaned.length === 11) cleaned = '0' + cleaned.slice(2)

  if (!/^0\d{9}$/.test(cleaned)) {
    throw new Error('Số điện thoại không hợp lệ. Yêu cầu 10 chữ số bắt đầu bằng 0.')
  }

  return cleaned
}

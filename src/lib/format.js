export const vnd = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ'

export const dateTime = (s) =>
  s ? new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''

export const dateOnly = (s) => (s ? new Date(s).toLocaleDateString('vi-VN') : '')

// "Áo thun Cotton" -> "ao-thun-cotton"
export function slugify(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const discountPercent = (price, compare) =>
  compare && compare > price ? Math.round((1 - price / compare) * 100) : 0

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from './supabase'

const CartContext = createContext(null)
const KEY = 'nova_cart_v1'

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return []
  }
}

// Mỗi dòng giỏ hàng: { variant_id, product_id, slug, name, image, color, size, price, quantity, stock }
export function CartProvider({ children }) {
  const [items, setItems] = useState(load)
  const [open, setOpen] = useState(false)
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items))
    } catch {}
  }, [items])

  // Cập nhật giá, tồn kho, tên, ảnh từ máy chủ; bỏ món đã bị xóa hoặc ngừng bán.
  // Trả về danh sách thay đổi để báo cho khách.
  const refresh = useCallback(async () => {
    const ids = itemsRef.current.map((i) => i.variant_id)
    if (!ids.length) return []
    const { data, error } = await supabase.from('product_variants')
      .select('id, stock, color, size, products(id, name, slug, price, images, is_active)').in('id', ids)
    if (error || !data) return []
    const byId = new Map(data.map((v) => [v.id, v]))
    const changes = []
    const next = itemsRef.current.flatMap((i) => {
      const v = byId.get(i.variant_id)
      if (!v || !v.products || !v.products.is_active) { changes.push(`${i.name} (${i.color} / ${i.size}) đã ngừng bán`); return [] }
      if (Number.isFinite(v.stock) && v.stock <= 0) { changes.push(`${i.name} (${i.color} / ${i.size}) đã hết hàng`); return [] }
      const p = v.products
      const price = Number.isFinite(p.price) ? p.price : i.price
      const stock = Number.isFinite(v.stock) ? v.stock : i.stock
      const quantity = Math.min(i.quantity, stock)
      if (quantity < i.quantity) changes.push(`${p.name || i.name} (${v.color} / ${v.size}) chỉ còn ${stock}`)
      if (price !== i.price) changes.push(`${p.name || i.name} đổi giá ${Number(i.price).toLocaleString('vi-VN')}đ → ${price.toLocaleString('vi-VN')}đ`)
      return [{ ...i, name: p.name || i.name, slug: p.slug || i.slug, price, image: p.images?.[0] || i.image, stock, color: v.color || i.color, size: v.size || i.size, quantity }]
    })
    setItems(next)
    return changes
  }, [])

  const add = (item, qty = 1) => {
    setItems((prev) => {
      const found = prev.find((i) => i.variant_id === item.variant_id)
      if (found) {
        return prev.map((i) =>
          i.variant_id === item.variant_id ? { ...i, quantity: Math.min(i.quantity + qty, item.stock || 99) } : i
        )
      }
      return [...prev, { ...item, quantity: qty }]
    })
    setOpen(true)
  }
  const update = (variant_id, quantity) =>
    setItems((prev) =>
      prev.map((i) => (i.variant_id === variant_id ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock || 99)) } : i))
    )
  const remove = (variant_id) => setItems((prev) => prev.filter((i) => i.variant_id !== variant_id))
  const clear = () => setItems([])

  const count = items.reduce((s, i) => s + i.quantity, 0)
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0)

  return (
    <CartContext.Provider value={{ items, add, update, remove, clear, count, subtotal, open, setOpen, refresh }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)

import { createContext, useContext, useEffect, useState } from 'react'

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

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items))
    } catch {}
  }, [items])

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
    <CartContext.Provider value={{ items, add, update, remove, clear, count, subtotal, open, setOpen }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)

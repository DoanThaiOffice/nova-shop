import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { isConfigured } from './lib/supabase'
import { useAuth } from './lib/auth'

import ShopLayout from './components/ShopLayout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth'
import Account from './pages/Account'
import MyOrder from './pages/MyOrder'
import News, { NewsDetail } from './pages/News'
import NotFound from './pages/NotFound'
import Wishlist from './pages/Wishlist'
import Coupons from './admin/Coupons'
import AdminReviews from './admin/Reviews'

import AdminLayout from './admin/AdminLayout'
import Dashboard from './admin/Dashboard'
import Orders from './admin/Orders'
import OrderEdit from './admin/OrderEdit'
import Products from './admin/Products'
import ProductForm from './admin/ProductForm'
import Inventory from './admin/Inventory'
import Categories from './admin/Categories'
import Posts from './admin/Posts'
import Customers from './admin/Customers'
import Staff from './admin/Staff'
import { Spinner } from './components/UI'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function RequireStaff({ perm, children }) {
  const { loading, user, isStaff, can } = useAuth()
  if (loading) return <Spinner page />
  if (!user) return <Navigate to="/admin/dang-nhap" replace />
  if (!isStaff) return <Navigate to="/" replace />
  if (perm && !can(perm)) return <div className="admin-denied">Bạn chưa được cấp quyền truy cập mục này. Liên hệ admin để được phân quyền.</div>
  return children
}

function RequireAdmin({ children }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) return <div className="admin-denied">Chỉ admin mới truy cập được mục này.</div>
  return children
}

export default function App() {
  if (!isConfigured) {
    return (
      <div className="setup-warning">
        <h1>Chưa cấu hình Supabase</h1>
        <p>
          Mở file <code>src/config.js</code> và điền <code>SUPABASE_URL</code>, <code>SUPABASE_ANON_KEY</code> của bạn
          (Supabase Dashboard → Project Settings → API). Xem hướng dẫn chi tiết trong <code>README.md</code>.
        </p>
      </div>
    )
  }

  return (
    <>
      <ScrollTop />
      <Routes>
        <Route element={<ShopLayout />}>
          <Route index element={<Home />} />
          <Route path="san-pham" element={<Shop />} />
          <Route path="hang-moi" element={<Shop mode="new" />} />
          <Route path="uu-dai" element={<Shop mode="sale" />} />
          <Route path="danh-muc/:slug" element={<Shop />} />
          <Route path="san-pham/:slug" element={<ProductDetail />} />
          <Route path="gio-hang" element={<Cart />} />
          <Route path="thanh-toan" element={<Checkout />} />
          <Route path="dang-nhap" element={<Login />} />
          <Route path="dang-ky" element={<Register />} />
          <Route path="quen-mat-khau" element={<ForgotPassword />} />
          <Route path="dat-lai-mat-khau" element={<ResetPassword />} />
          <Route path="tai-khoan" element={<Account />} />
          <Route path="don-hang/:id" element={<MyOrder />} />
          <Route path="bang-tin" element={<News />} />
          <Route path="yeu-thich" element={<Wishlist />} />
          <Route path="bang-tin/:slug" element={<NewsDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="admin/dang-nhap" element={<Login admin />} />
        <Route path="admin" element={<RequireStaff><AdminLayout /></RequireStaff>}>
          <Route index element={<Dashboard />} />
          <Route path="don-hang" element={<RequireStaff perm="orders.view"><Orders /></RequireStaff>} />
          <Route path="don-hang/:id" element={<RequireStaff perm="orders.view"><OrderEdit /></RequireStaff>} />
          <Route path="san-pham" element={<RequireStaff perm="products.manage"><Products /></RequireStaff>} />
          <Route path="san-pham/moi" element={<RequireStaff perm="products.manage"><ProductForm /></RequireStaff>} />
          <Route path="san-pham/:id" element={<RequireStaff perm="products.manage"><ProductForm /></RequireStaff>} />
          <Route path="danh-muc" element={<RequireStaff perm="products.manage"><Categories /></RequireStaff>} />
          <Route path="ton-kho" element={<RequireStaff perm="inventory.manage"><Inventory /></RequireStaff>} />
          <Route path="bang-tin" element={<RequireStaff perm="posts.manage"><Posts /></RequireStaff>} />
          <Route path="khach-hang" element={<RequireStaff perm="customers.view"><Customers /></RequireStaff>} />
          <Route path="ma-giam-gia" element={<RequireStaff perm="coupons.manage"><Coupons /></RequireStaff>} />
          <Route path="danh-gia" element={<RequireStaff perm="reviews.manage"><AdminReviews /></RequireStaff>} />
          <Route path="nhan-vien" element={<RequireAdmin><Staff /></RequireAdmin>} />
        </Route>
      </Routes>
    </>
  )
}

import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { supabase } from './lib/supabase'
import { AuthProvider } from './lib/auth'
import { CartProvider } from './lib/cart'
import { ToastProvider } from './lib/toast'
import { SocialProvider } from './lib/social'
import './styles.css'

async function start() {
  // Link trong email (xác nhận đăng ký / đặt lại mật khẩu) trả về dạng #access_token=...
  // Chờ Supabase đọc token trước, rồi mới chuyển sang trang phù hợp.
  const hash = window.location.hash
  if (hash.includes('access_token') || hash.includes('error_description')) {
    await supabase.auth.getSession()
    const back = sessionStorage.getItem('nova_after_login')
    sessionStorage.removeItem('nova_after_login')
    window.location.hash = hash.includes('type=recovery') ? '#/dat-lai-mat-khau' : `#${back || '/tai-khoan'}`
  }

  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <HashRouter>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <SocialProvider>
                <App />
              </SocialProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </HashRouter>
    </React.StrictMode>
  )
}

start()

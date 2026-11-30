import { createRoot } from 'react-dom/client'
import '@/styles/index.css'
import useThemeStore from '@/stores/themeStore.js'
import { DEFAULT_THEME } from '@/lib/themes.js'
import App from '@/app/App.jsx'

// Trang giới thiệu ("/") luôn dùng bảng màu mặc định, kể cả màn hình chờ.
if (window.location.pathname === '/') {
  useThemeStore.getState().previewTheme(DEFAULT_THEME)
}

createRoot(document.getElementById('root')).render(
  <App />
)

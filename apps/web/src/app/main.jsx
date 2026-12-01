import { createRoot } from 'react-dom/client'
import '@/styles/index.css'
import useThemeStore from '@/stores/themeStore.js'
import { DEFAULT_THEME } from '@/lib/themes.js'
import App from '@/app/App.jsx'

// Trang công khai luôn dùng bảng màu mặc định, kể cả màn hình chờ.
const PUBLIC_PATHS = ['/', '/login', '/register']

if (PUBLIC_PATHS.includes(window.location.pathname)) {
  useThemeStore.getState().previewTheme(DEFAULT_THEME)
}

createRoot(document.getElementById('root')).render(
  <App />
)

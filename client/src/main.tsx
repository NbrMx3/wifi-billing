import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import AdminApp from './AdminApp.tsx'
import App from './App.tsx'
import PwaStatus from './PwaStatus.tsx'

const isAdminRoute = window.location.pathname.startsWith('/admin')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PwaStatus />
    {isAdminRoute ? <AdminApp /> : <App />}
  </StrictMode>,
)

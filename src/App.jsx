import Icon from './icons'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import TermsPage from './pages/TermsPage'
import TermPage from './pages/TermPage'
import GpaxPage from './pages/GpaxPage'
import SettingsPage from './pages/SettingsPage'
import LoginPage from './pages/LoginPage'
import { displayName, useAuth } from './auth'
import { useStore } from './store'
import { cloudEnabled } from './lib/supabase'

const SYNC = {
  loading: ['clock', 'กำลังโหลด…'],
  saving: ['clock', 'กำลังบันทึก…'],
  saved: ['cloud', 'ซิงก์แล้ว'],
  error: ['alert', 'ซิงก์ไม่สำเร็จ'],
}

function Account() {
  const { user } = useAuth()
  const { sync, syncNow, logout } = useStore()
  const busy = sync === 'loading' || sync === 'saving'
  if (!cloudEnabled) return null
  if (!user) return <NavLink to="/login" className="login-btn">เข้าสู่ระบบ</NavLink>
  return (
    <div className="account">
      <span className={`sync ${sync}`} role="status" title={sync === 'error' ? 'ซิงก์ไม่สำเร็จ แอปจะลองใหม่เองอัตโนมัติ' : SYNC[sync]?.[1]}>
        <Icon name={SYNC[sync]?.[0] ?? 'cloud'} /> <span className="sync-label">{SYNC[sync]?.[1]}</span>
      </span>
      <button className={`ghost sync-btn ${sync === 'error' ? 'attention' : ''}`} onClick={syncNow} disabled={busy}
        aria-label="ซิงก์อีกครั้ง" title={sync === 'error' ? 'ลองซิงก์ใหม่ตอนนี้' : 'ดึงข้อมูลล่าสุดจากคลาวด์'}>
        <Icon name="refresh" className={busy ? 'spin' : ''} /><span className="hide-md">ซิงก์อีกครั้ง</span>
      </button>
      <div className="who" title={user.email}>
        <span className="avatar" aria-hidden="true">{displayName(user).charAt(0).toUpperCase()}</span>
        <span className="who-text"><b>{displayName(user)}</b><small>{user.email}</small></span>
      </div>
      <button className="ghost" onClick={logout} aria-label="ออกจากระบบ" title="ออกจากระบบ">
        <Icon name="logout" /><span className="hide-md">ออกจากระบบ</span>
      </button>
    </div>
  )
}

export default function App() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/terms" className="brand">
            <span className="brand-mark"><Icon name="cap" size="1.15em" /></span> คำนวณเกรด
          </Link>
          {/* จอเล็กแถบนี้ย้ายไปอยู่ด้านล่างจอแบบแท็บของแอปมือถือ */}
          <nav className="tabs" aria-label="เมนูหลัก">
            <NavLink to="/terms"><Icon name="book" /> เทอม</NavLink>
            <NavLink to="/gpax"><Icon name="trophy" /> GPAX</NavLink>
            <NavLink to="/settings"><Icon name="sliders" /> ตั้งค่า</NavLink>
          </nav>
          <Account />
        </div>
      </header>
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Navigate to="/terms" replace />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/terms/:id" element={<TermPage />} />
          <Route path="/gpax" element={<GpaxPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/terms" replace />} />
        </Routes>
      </main>
    </>
  )
}

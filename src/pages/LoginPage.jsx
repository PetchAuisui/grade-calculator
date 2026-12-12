import Icon from '../icons'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { cloudEnabled } from '../lib/supabase'

export default function LoginPage() {
  const { user, loading, signIn, signUp } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  if (!cloudEnabled) {
    return (
      <div className="card">
        <h3>ยังไม่ได้ตั้งค่าระบบ login</h3>
        <p className="hint">ตอนนี้แอปเก็บข้อมูลในเครื่องนี้อย่างเดียว ตั้งค่า Supabase ตามขั้นตอนใน README เพื่อเปิดใช้ login และซิงก์ข้ามอุปกรณ์</p>
      </div>
    )
  }
  if (!loading && user) return <Navigate to="/terms" replace />

  // สมัครสำเร็จ -> ปิด popup แล้วสลับไปหน้าเข้าสู่ระบบ
  const closeMsg = () => {
    if (msg?.ok) { setMode('in'); setPassword(''); setConfirm('') }
    setMsg(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (mode === 'up' && password !== confirm) return setMsg({ ok: false, text: 'รหัสผ่านทั้งสองช่องไม่ตรงกัน' })
    setBusy(true); setMsg(null)
    const { data, error } = mode === 'in' ? await signIn(email, password) : await signUp(email, password, name.trim())
    setBusy(false)
    if (error) return setMsg({ ok: false, text: error.message })
    if (mode === 'up' && !data.session) return setMsg({ ok: true, text: 'สมัครแล้ว กรุณาเช็กอีเมลเพื่อยืนยัน แล้วกลับมาเข้าสู่ระบบ' })
    nav('/terms')
  }

  return (
    <div className="login-wrap">
    <div className="intro">
      <h2>เกรดของคุณ<br />เปิดดูได้ทุกเครื่อง</h2>
      <ul>
        <li><span className="intro-ic"><Icon name="cloud" /></span> บันทึกเทอม รายวิชา และคะแนนไว้บนคลาวด์</li>
        <li><span className="intro-ic"><Icon name="phone" /></span> แก้ไขได้จากมือถือ แท็บเล็ต หรือคอมพิวเตอร์</li>
        <li><span className="intro-ic"><Icon name="lock" /></span> ข้อมูลของคุณเห็นได้เฉพาะคุณเท่านั้น</li>
      </ul>
    </div>
    <form className="card auth" onSubmit={submit} aria-label={mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}>
      <div className="seg auth-mode" role="group" aria-label="เลือกการเข้าใช้">
        <button type="button" aria-pressed={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setMsg(null); setConfirm('') }}>เข้าสู่ระบบ</button>
        <button type="button" aria-pressed={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setMsg(null) }}>สมัครสมาชิก</button>
      </div>
      {mode === 'up' && (
        <label>ชื่อ-นามสกุล
          <input required autoComplete="name" placeholder="เช่น สมชาย ใจดี" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      <label>อีเมล
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label><span>รหัสผ่าน{mode === 'up' && <small> (อย่างน้อย 6 ตัว)</small>}</span>
        <input type="password" required minLength={6} autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {mode === 'up' && (
        <label>ยืนยันรหัสผ่านอีกครั้ง
          <input type="password" required minLength={6} autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
      )}
      <button className="primary block" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button>
      <p className="hint center">ไม่ล็อกอินก็ใช้ได้ ข้อมูลจะเก็บในเครื่องนี้ <Link to="/terms">ใช้ต่อโดยไม่ล็อกอิน</Link></p>
      {msg && (
        <div className="modal-bg" onClick={closeMsg}>
          <div className="modal" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            <div className={`modal-icon ${msg.ok ? 'ok' : 'no'}`}><Icon name={msg.ok ? 'check' : 'alert'} size="2.4rem" /></div>
            <p>{msg.text}</p>
            <button type="button" className="primary" autoFocus onClick={closeMsg}>ตกลง</button>
          </div>
        </div>
      )}
    </form>
    </div>
  )
}

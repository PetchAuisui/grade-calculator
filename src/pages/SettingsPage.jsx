import Icon from '../icons'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { cloudEnabled } from '../lib/supabase'
import { displayName, useAuth } from '../auth'
import { DEFAULT_SCALE, toNum } from '../lib/grade'

export default function SettingsPage() {
  const store = useStore()
  const { scale, setScale } = store
  const file = useRef(null)
  const { user, updateName } = useAuth()
  const [name, setName] = useState(user?.user_metadata?.display_name ?? '')
  const [saved, setSaved] = useState('')
  const saveName = async (e) => {
    e.preventDefault()
    const { error } = await updateName(name.trim())
    setSaved(error ? 'บันทึกไม่สำเร็จ: ' + error.message : 'บันทึกแล้ว')
  }
  const patch = (i, p) => setScale(scale.map((s, j) => (j === i ? { ...s, ...p } : s)))

  const exportJson = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ scale: store.scale, terms: store.terms }, null, 2)], { type: 'application/json' }))
    a.download = 'grades-backup.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const importJson = async (e) => {
    try {
      const s = JSON.parse(await e.target.files[0].text())
      if (!Array.isArray(s.terms) || !Array.isArray(s.scale)) throw new Error()
      if (confirm('นำเข้าจะแทนที่ข้อมูลปัจจุบันทั้งหมด ต้องการต่อหรือไม่?')) store.setAll({ scale: s.scale, terms: s.terms })
    } catch { alert('ไฟล์ไม่ถูกต้อง') }
    e.target.value = ''
  }

  return (
    <div className="narrow">
      <h2 className="page-title">ตั้งค่า</h2>
      {cloudEnabled && user && (
        <form className="card" onSubmit={saveName}>
          <h3>บัญชี</h3>
          <p className="hint">อีเมล: {user.email} · แสดงเป็น "{displayName(user)}"</p>
          <label className="field">ชื่อ-นามสกุล (ชื่อที่แสดง)
            <input value={name} autoComplete="name" onChange={(e) => { setName(e.target.value); setSaved('') }} placeholder="เช่น สมชาย ใจดี" />
          </label>
          <div className="actions">
            <button className="primary" disabled={!name.trim()}>บันทึกชื่อ</button>
            {saved && <span className="muted inline" role="status">{saved}</span>}
          </div>
        </form>
      )}
      <div className="card">
        <h3>เกณฑ์เกรด</h3>
        <p className="hint">ได้เกรดที่คะแนนขั้นต่ำสูงสุดที่คะแนนถึง (ต่ำกว่าทุกเกณฑ์ได้เกรดต่ำสุด) ค่าเริ่มต้นเป็นเกณฑ์ 4.0</p>
        <table className="scale">
          <thead><tr><th>เกรด</th><th className="r">คะแนนขั้นต่ำ</th><th className="r">แต้ม</th><th><span className="sr-only">ลบ</span></th></tr></thead>
          <tbody>
            {scale.map((s, i) => s.nogpa ? (
              <tr key={i} className="special">
                <td><span className={`gchip ${s.pass ? 'pass' : 'fail'}`}>{s.g}</span></td>
                <td colSpan={3} className="muted">{s.pass ? 'ผ่าน' : 'ไม่ผ่าน'} · เลือกเองในหน้าเทอม ไม่คิดเข้า GPA/GPAX</td>
              </tr>
            ) : (
              <tr key={i}>
                <td><input aria-label={`ชื่อเกรดแถวที่ ${i + 1}`} value={s.g} onChange={(e) => patch(i, { g: e.target.value })} /></td>
                <td><input className="r" type="number" inputMode="decimal" step="0.01" aria-label={`คะแนนขั้นต่ำของเกรด ${s.g}`} value={s.min} onChange={(e) => patch(i, { min: toNum(e.target.value) ?? 0 })} /></td>
                <td><input className="r" type="number" inputMode="decimal" step="0.1" aria-label={`แต้มของเกรด ${s.g}`} value={s.pt} onChange={(e) => patch(i, { pt: toNum(e.target.value) ?? 0 })} /></td>
                <td><button className="ghost icon-btn f-del" aria-label={`ลบเกรด ${s.g}`} title="ลบเกรดนี้" disabled={scale.filter((x) => !x.nogpa).length <= 1} onClick={() => setScale(scale.filter((_, j) => j !== i))}><Icon name="x" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="actions">
          <button onClick={() => setScale([...scale.filter((x) => !x.nogpa), { g: '?', min: 0, pt: 0 }, ...scale.filter((x) => x.nogpa)])}><Icon name="plus" /> เพิ่มเกรด</button>
          <button className="ghost" onClick={() => setScale(structuredClone(DEFAULT_SCALE))}><Icon name="repeat" /> คืนค่าเริ่มต้น</button>
        </div>
      </div>

      <div className="card">
        <h3>สำรองข้อมูล</h3>
        <p className="hint">{cloudEnabled && user ? 'ข้อมูลซิงก์กับบัญชีของคุณแล้ว ' : 'ข้อมูลเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น '}ส่งออกเป็นไฟล์ JSON เพื่อสำรองหรือย้ายเครื่อง</p>
        <div className="actions">
          <button onClick={exportJson}><Icon name="download" /> ส่งออก JSON</button>
          <button onClick={() => file.current.click()}><Icon name="upload" /> นำเข้า JSON</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={importJson} />
        </div>
      </div>

      <div className="card danger-zone">
        <h3>ลบข้อมูลทั้งหมด</h3>
        <p className="hint">ลบทุกเทอม รายวิชา และเกณฑ์เกรด{cloudEnabled && user ? 'ทั้งในเครื่องนี้และในบัญชีของคุณ' : 'ในเครื่องนี้'} กู้คืนไม่ได้ ถ้ายังไม่ได้ส่งออกไฟล์สำรองไว้ ข้อมูลจะหายถาวร</p>
        <button className="danger" onClick={() => confirm('ลบข้อมูลทั้งหมดถาวร?') && store.reset()}><Icon name="trash" /> ลบข้อมูลทั้งหมด</button>
      </div>
    </div>
  )
}

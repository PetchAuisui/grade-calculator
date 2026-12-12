import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../icons'
import { useStore } from '../store'
import StatusBadge from '../components/StatusBadge'
import GpaMeter from '../components/GpaMeter'
import { fmt, gpaxUpTo, isDraft, termStats, totals } from '../lib/grade'

// การ์ดเทอมหนึ่งใบ: กดเพื่อเข้าเทอม, เมนู ⋯ สำหรับแก้ชื่อ/เปลี่ยนสถานะ/ลบโดยไม่ต้องเข้าไป
function TermCard({ term }) {
  const { terms, scale, updateTerm, deleteTerm } = useStore()
  const nav = useNavigate()
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(term.name)
  const wrap = useRef(null)
  const s = termStats(term, scale)

  useEffect(() => {
    if (!menu) return
    const close = (e) => { if (!wrap.current?.contains(e.target)) setMenu(false) }
    const esc = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menu])

  const startEdit = () => { setName(term.name); setMenu(false); setEditing(true) }
  const commit = () => { updateTerm(term.id, { name: name.trim() || term.name }); setEditing(false) }
  const remove = () => {
    setMenu(false)
    if (confirm(`ลบ "${term.name}" และรายวิชาทั้งหมดในเทอมนี้?`)) deleteTerm(term.id)
  }

  return (
    <div className="card term-card" onClick={() => !editing && nav(`/terms/${term.id}`)}>
      <div className="card-top" onClick={(e) => e.stopPropagation()}>
        {editing ? (
          <input
            className="rename" autoFocus value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false) }}
          />
        ) : (
          <Link to={`/terms/${term.id}`} className="term-name">{term.name || '(ไม่มีชื่อ)'}</Link>
        )}
        <StatusBadge term={term} />
        <div className="menu-wrap" ref={wrap}>
          <button className="ghost icon-btn" aria-label="ตัวเลือกเทอม" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <Icon name="more" size="1.3em" />
          </button>
          {menu && (
            <div className="menu" role="menu">
              <button role="menuitem" onClick={startEdit}><Icon name="pencil" /> แก้ไขชื่อ</button>
              <button role="menuitem" onClick={() => { updateTerm(term.id, { status: isDraft(term) ? 'final' : 'draft' }); setMenu(false) }}>
                <Icon name={isDraft(term) ? 'check' : 'flask'} /> {isDraft(term) ? 'ทำเป็นเกรดออกแล้ว' : 'ทำเป็นทดลอง'}
              </button>
              <button role="menuitem" className="danger" onClick={remove}><Icon name="trash" /> ลบเทอม</button>
            </div>
          )}
        </div>
      </div>
      <div className="term-gpa">
        <span className="big">{fmt(s.gpa)}</span>
        <span className="muted">GPA เทอม</span>
      </div>
      <GpaMeter value={s.gpa} scale={scale} />
      <div className="term-meta">
        <span>{term.courses.length} วิชา · {s.allCr} หน่วยกิต</span>
        <span>GPAX ถึงเทอมนี้ <b>{fmt(gpaxUpTo(terms, term.id, scale))}</b></span>
      </div>
      {s.pendCr > 0 && <span className="tag"><Icon name="clock" size="1em" /> รอผล {s.pendCr} หน่วยกิต</span>}
    </div>
  )
}

// หน้ารวมเทอม: เลือกเทอมเพื่อเข้าไปแก้รายวิชา
export default function TermsPage() {
  const { terms, scale, addTerm } = useStore()
  const nav = useNavigate()
  const add = () => nav(`/terms/${addTerm()}`)
  const finals = terms.filter((t) => !isDraft(t))
  const tot = totals(finals, scale)

  return (
    <>
      {terms.length > 0 && (
      <section className="card overview" aria-label="สรุปเกรดรวม">
        <div className="overview-main">
          <span className="eyebrow">GPAX สะสม</span>
          <b className="hero-num">{fmt(tot.gpax)}</b>
          <GpaMeter value={tot.gpax} scale={scale} className="lg" />
          <span className="muted">
            {tot.gpax == null ? 'ใส่คะแนนในเทอมที่เกรดออกแล้วเพื่อเริ่มคำนวณ' : `จาก ${finals.length} เทอมที่เกรดออกแล้ว`}
          </span>
        </div>
        <div className="facts-col">
          <dl className="facts">
            <div><dt>หน่วยกิตที่มีเกรด</dt><dd>{tot.cr}</dd></div>
            <div><dt>รายวิชา</dt><dd>{tot.subjects}</dd></div>
            {tot.passCr > 0 && <div><dt>หน่วยกิต S (ผ่าน)</dt><dd>{tot.passCr}</dd></div>}
          </dl>
          <Link to="/gpax" className="more-link">ดูสรุปรายเทอม <Icon name="back" size="1em" className="flip" /></Link>
        </div>
      </section>
      )}

      <div className="page-head">
        <h2>เทอมทั้งหมด</h2>
        {terms.length > 0 && <button className="primary" onClick={add}><Icon name="plus" /> เพิ่มเทอม</button>}
      </div>
      {terms.length === 0 ? (
        <div className="card empty">
          <Icon name="book" size="2rem" />
          <p>ยังไม่มีเทอม เพิ่มเทอมแรกแล้วใส่รายวิชากับคะแนนได้เลย</p>
          <button className="primary" onClick={add}><Icon name="plus" /> เพิ่มเทอมแรก</button>
        </div>
      ) : (
        <div className="grid">
          {terms.map((t) => <TermCard key={t.id} term={t} />)}
        </div>
      )}
    </>
  )
}

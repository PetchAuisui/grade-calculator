import Icon from '../icons'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store'
import {
  describeNeed, fmt, gpaxUpTo, gradeOf, isDraft, newCourse, requiredAvg, termStats, toNum, totals,
} from '../lib/grade'

// หน้าเดียวของ 1 เทอม: รายวิชา, GPA เทอมนี้, คำนวณย้อนกลับเฉพาะเทอมนี้
export default function TermPage() {
  const { id } = useParams()
  const { terms, scale, updateTerm, deleteTerm } = useStore()
  const nav = useNavigate()
  const term = terms.find((t) => t.id === id)
  if (!term) return <Navigate to="/terms" replace />

  const stats = termStats(term, scale)
  // GPAX เป้าหมายนับเฉพาะเทอมที่เกรดออกแล้ว + เทอมนี้
  const all = totals(terms.filter((t) => t.id === id || !isDraft(t)), scale)
  const setCourses = (courses) => updateTerm(id, { courses })
  const patchCourse = (cid, patch) =>
    setCourses(term.courses.map((c) => (c.id === cid ? { ...c, ...patch } : c)))

  const goals = []
  if (stats.pendCr > 0) {
    if (term.target != null)
      goals.push({ icon: 'target', label: `GPA เทอมนี้ ${fmt(term.target)}`, ...describeNeed(requiredAvg(term.target, stats.cr, stats.pts, stats.pendCr), scale) })
    if (term.targetX != null)
      goals.push({ icon: 'trophy', label: `GPAX รวม ${fmt(term.targetX)}`, ...describeNeed(requiredAvg(term.targetX, all.cr, all.pts, stats.pendCr), scale) })
  }

  return (
    <>
      <Link to="/terms" className="back"><Icon name="back" /> เทอมทั้งหมด</Link>
      <div className="cols">
      <div className="card term-main">
        <div className="term-head">
          <input className="tname" aria-label="ชื่อเทอม" value={term.name} placeholder="ชื่อเทอม" onChange={(e) => updateTerm(id, { name: e.target.value })} />
          <button className="ghost icon-btn" title="ลบเทอม" aria-label="ลบเทอม" onClick={() => { if (confirm(`ลบ "${term.name}" ?`)) { deleteTerm(id); nav('/terms') } }}><Icon name="trash" size="1.2em" /></button>
        </div>
        <div className="status-row">
          <span className="muted" id="status-label">สถานะเทอม</span>
          <div className="seg" role="group" aria-labelledby="status-label">
            <button type="button" className={!isDraft(term) ? 'on' : ''} aria-pressed={!isDraft(term)} onClick={() => updateTerm(id, { status: 'final' })}>
              <Icon name="check" size="1em" /> เกรดออกแล้ว
            </button>
            <button type="button" className={isDraft(term) ? 'on' : ''} aria-pressed={isDraft(term)} onClick={() => updateTerm(id, { status: 'draft' })}>
              <Icon name="flask" size="1em" /> ทดลอง
            </button>
          </div>
        </div>
        {isDraft(term) && <p className="hint">เทอมทดลองไม่ถูกนับรวมใน GPAX (เปิดดูรวมได้ที่หน้า GPAX)</p>}
        <div className="summary">
          <div className="stat"><b>{fmt(stats.gpa)}</b><span>GPA เทอมนี้</span></div>
          <div className="stat"><b>{fmt(gpaxUpTo(terms, id, scale))}</b><span>GPAX รวมถึงเทอมนี้</span></div>
          <div className="stat"><b>{stats.allCr}</b><span>หน่วยกิตเทอมนี้</span></div>
        </div>

        <div className="course-head" aria-hidden="true">
          <span>รายวิชา</span><span className="r">หน่วยกิต</span><span className="r">คะแนน</span><span>เกรด</span><span className="c">ผล</span><span />
        </div>
        <ul className="courses">
          {term.courses.map((c, i) => {
            const g = gradeOf(c, scale)
            const label = c.name || `วิชาที่ ${i + 1}`
            return (
              <li className="course" key={c.id}>
                <label className="f-name"><span className="lbl">ชื่อวิชา</span>
                  <input value={c.name} placeholder={`วิชาที่ ${i + 1}`} onChange={(e) => patchCourse(c.id, { name: e.target.value })} />
                </label>
                <label className="f-credit"><span className="lbl">หน่วยกิต</span>
                  <input type="number" inputMode="decimal" min="0" step="0.5" value={c.credit ?? ''} onChange={(e) => patchCourse(c.id, { credit: toNum(e.target.value) })} />
                </label>
                <label className="f-score"><span className="lbl">คะแนน</span>
                  <input type="number" inputMode="decimal" min="0" max="100" step="0.01" placeholder="0–100" value={c.score ?? ''} onChange={(e) => patchCourse(c.id, { score: toNum(e.target.value) })} />
                </label>
                <label className="f-grade"><span className="lbl">เกรด</span>
                  <select value={c.grade} onChange={(e) => patchCourse(c.id, { grade: e.target.value })}>
                    <option value="auto">ตามคะแนน</option>
                    {scale.map((s) => <option key={s.g} value={s.g}>{s.g}</option>)}
                  </select>
                </label>
                <div className="f-result">
                  {g ? (
                    <span className={`gchip ${g.nogpa ? (g.pass ? 'pass' : 'fail') : ''}`}>
                      {g.g}<small>{g.nogpa ? (g.pass ? 'ผ่าน' : 'ไม่ผ่าน') : fmt(g.pt, 1)}</small>
                    </span>
                  ) : <span className="gchip none" title="ยังไม่มีเกรด">–<span className="sr-only">ยังไม่มีเกรด</span></span>}
                </div>
                <button className="ghost icon-btn f-del" title="ลบวิชา" aria-label={`ลบ ${label}`} onClick={() => setCourses(term.courses.filter((x) => x.id !== c.id))}><Icon name="x" /></button>
              </li>
            )
          })}
        </ul>
        <button className="add-row" onClick={() => setCourses([...term.courses, newCourse()])}><Icon name="plus" /> เพิ่มวิชา</button>
      </div>

      <div className="card side">
        <h3><Icon name="target" /> ต้องได้เกรดเท่าไรถึงจะถึงเป้า</h3>
        <p className="hint">เว้นคะแนนของวิชาที่ยังไม่ออกผลไว้ แล้วใส่เป้าหมาย แอปจะบอกว่าวิชาเหล่านั้นต้องได้เฉลี่ยเท่าไร</p>
        <div className="goal-inputs">
          <label>เป้า GPA เทอมนี้
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="เช่น 3.50" value={term.target ?? ''} onChange={(e) => updateTerm(id, { target: toNum(e.target.value) })} />
          </label>
          <label>เป้า GPAX รวมทุกเทอม
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="เช่น 3.25" value={term.targetX ?? ''} onChange={(e) => updateTerm(id, { targetX: toNum(e.target.value) })} />
          </label>
        </div>
        <div className="rev" aria-live="polite">
          {stats.pendCr <= 0 && <div className="info">ทุกวิชาในเทอมนี้มีเกรดแล้ว เว้นคะแนนวิชาที่ยังไม่ออกผลเพื่อคำนวณ</div>}
          {stats.pendCr > 0 && !goals.length && <div className="info">ใส่เป้าหมายด้านบนเพื่อดูผล</div>}
          {goals.map((g) => <div key={g.label} className={g.level}><b><Icon name={g.icon} /> {g.label}</b><span>{g.text}</span></div>)}
        </div>
      </div>
      </div>
    </>
  )
}

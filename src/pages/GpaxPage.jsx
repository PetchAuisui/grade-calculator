import Icon from '../icons'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { cumulative, describeNeed, fmt, isDraft, requiredAvg, toNum, totals } from '../lib/grade'
import StatusBadge from '../components/StatusBadge'
import GpaMeter from '../components/GpaMeter'

// หน้า GPAX รวมทุกเทอม แยกจากหน้าเทอมโดยสิ้นเชิง
export default function GpaxPage() {
  const { terms, scale } = useStore()
  const [target, setTarget] = useState('')
  const [futureCr, setFutureCr] = useState('')
  const [withDraft, setWithDraft] = useState(false)
  const drafts = terms.filter(isDraft).length
  const counted = withDraft ? terms : terms.filter((t) => !isDraft(t))
  const tot = totals(counted, scale)
  const rows = cumulative(counted, scale)

  const t = toNum(target), f = toNum(futureCr)
  const plan = t != null && f != null && f > 0 ? describeNeed(requiredAvg(t, tot.cr, tot.pts, f), scale) : null

  return (
    <>
      <section className="card overview" aria-label="GPAX">
        <div className="overview-main">
          <span className="eyebrow">GPAX {withDraft ? 'รวมเทอมทดลอง' : 'เฉพาะเทอมที่เกรดออกแล้ว'}</span>
          <b className="hero-num">{fmt(tot.gpax)}</b>
          <GpaMeter value={tot.gpax} scale={scale} className="lg" />
          {drafts > 0 && (
            <label className="check">
              <input type="checkbox" checked={withDraft} onChange={(e) => setWithDraft(e.target.checked)} />
              รวมเทอมทดลอง ({drafts} เทอม) ในการคำนวณ
            </label>
          )}
        </div>
        <div className="facts-col">
          <dl className="facts">
            <div><dt>หน่วยกิตที่มีเกรด</dt><dd>{tot.cr}</dd></div>
            <div><dt>เทอมที่นับ</dt><dd>{counted.length}</dd></div>
            {tot.passCr > 0 && <div><dt>หน่วยกิต S (ผ่าน) ไม่คิดเกรด</dt><dd>{tot.passCr}</dd></div>}
          </dl>
        </div>
      </section>

      <div className="cols">
      <div className="card">
        <h3>สรุปรายเทอม</h3>
        {rows.length === 0 ? (
          <p className="empty">ยังไม่มีเทอมที่เกรดออกแล้ว <Link to="/terms">ไปที่หน้าเทอม</Link></p>
        ) : (
          <table className="plain">
            <thead><tr><th>เทอม</th><th className="r">หน่วยกิต</th><th>GPA</th><th className="r">GPAX สะสม</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.term.id}>
                  <td className="term-col"><Link to={`/terms/${r.term.id}`}>{r.term.name || '(ไม่มีชื่อ)'}</Link> {isDraft(r.term) && <StatusBadge term={r.term} />}</td>
                  <td className="r">{r.cr}</td>
                  <td><div className="gpa-cell"><span>{fmt(r.gpa)}</span><GpaMeter value={r.gpa} scale={scale} className="hide-sm" /></div></td>
                  <td className="r"><b>{fmt(r.gpax)}</b></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>รวม</td><td className="r">{tot.cr}</td><td /><td className="r"><b>{fmt(tot.gpax)}</b></td></tr></tfoot>
          </table>
        )}
      </div>

      <div className="card side">
        <h3><Icon name="repeat" /> วางแผน GPAX</h3>
        <p className="hint">อยากจบด้วย GPAX เท่าไร ใส่เป้าและหน่วยกิตที่ยังต้องเรียน แล้วดูว่าต้องได้เฉลี่ยเท่าไร</p>
        <div className="goal-inputs">
          <label>เป้า GPAX
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="เช่น 3.00" value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <label>หน่วยกิตที่จะเรียนเพิ่ม
            <input type="number" inputMode="numeric" min="0" step="1" placeholder="เช่น 60" value={futureCr} onChange={(e) => setFutureCr(e.target.value)} />
          </label>
        </div>
        <div className="rev" aria-live="polite">
          {plan ? <div className={plan.level}>{plan.text.replace('ต้องได้แต้มเฉลี่ย', 'GPA เฉลี่ยจากหน่วยกิตที่เหลือต้อง')}</div> : <div className="info">ใส่เป้าหมายและหน่วยกิตที่จะเรียนเพิ่ม</div>}
        </div>
      </div>
      </div>
    </>
  )
}

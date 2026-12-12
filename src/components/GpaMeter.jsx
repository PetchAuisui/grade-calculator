import { gpaScale } from '../lib/grade'

// แต้มสูงสุดของตารางเกณฑ์ (ปกติ 4.0) ใช้เป็นความยาวเต็มของแถบ
export const maxPoint = (scale) => Math.max(0, ...gpaScale(scale).map((s) => s.pt)) || 4

// ระดับสีของแถบ เทียบกับแต้มสูงสุด (4.0: ≥3.5 ดีมาก, ≥2.5 ดี, ≥2.0 พอใช้, ต่ำกว่านั้นเสี่ยง)
export const band = (gpa, max) => {
  if (gpa == null) return 'none'
  const r = gpa / max
  return r >= 0.875 ? 'hi' : r >= 0.625 ? 'mid' : r >= 0.5 ? 'lo' : 'risk'
}

// แถบแสดง GPA เทียบกับแต้มเต็ม ตัวเลขอยู่ข้างๆ เสมอ แถบนี้จึงซ่อนจาก screen reader
export default function GpaMeter({ value, scale, className = '' }) {
  const max = maxPoint(scale)
  const pct = value == null ? 0 : Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={`meter ${band(value, max)} ${className}`} aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

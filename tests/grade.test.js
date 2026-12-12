import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_SCALE, cumulative, describeNeed, fmt, gpaxUpTo, gradeOf, requiredAvg, termStats, toNum, totals, withSpecial,
} from '../src/lib/grade.js'

const scale = structuredClone(DEFAULT_SCALE)
const course = (credit, score, grade = 'auto') => ({ id: Math.random().toString(36), name: '', credit, score, grade })
const term = (id, courses, status = 'final') => ({ id, name: id, status, courses })

test('gradeOf ตัดเกรดจากคะแนนตามขั้นต่ำของแต่ละเกรด', () => {
  const g = (score) => gradeOf(course(3, score), scale)?.g
  assert.equal(g(100), 'A')
  assert.equal(g(80), 'A')
  assert.equal(g(79.99), 'B+')
  assert.equal(g(75), 'B+')
  assert.equal(g(50), 'D')
  assert.equal(g(49.99), 'F')
  assert.equal(g(0), 'F')
})

test('gradeOf: ยังไม่มีคะแนนคือยังไม่ออกเกรด', () => {
  assert.equal(gradeOf(course(3, null), scale), null)
})

test('gradeOf: เลือกเกรดเองชนะคะแนน และ S/U ได้จากการเลือกเองเท่านั้น', () => {
  assert.equal(gradeOf(course(3, 95, 'C'), scale).g, 'C')
  assert.equal(gradeOf(course(1, null, 'S'), scale).nogpa, true)
  // S/U มี min 0 แต่ต้องไม่ถูกตัดให้อัตโนมัติจากคะแนน
  assert.notEqual(gradeOf(course(1, 10), scale).g, 'S')
})

test('gradeOf: คะแนนต่ำกว่าขั้นต่ำทุกเกรดได้เกรดต่ำสุด ไม่ใช่ยังไม่ออกเกรด', () => {
  assert.equal(gradeOf(course(3, -5), scale).g, 'F')
  // ผู้ใช้ลบแถว F ออกจากตารางเกณฑ์ แล้วใส่คะแนน 30
  const noF = scale.filter((s) => s.g !== 'F')
  assert.equal(gradeOf(course(3, 30), noF).g, 'D')
  const s = termStats(term('t', [course(3, 85), course(3, 30)]), noF)
  assert.equal(s.pendCr, 0)
  assert.equal(s.gpa, 2.5)
})

test('gradeOf: ตารางที่มีแต่ S/U ตัดเกรดจากคะแนนไม่ได้', () => {
  assert.equal(gradeOf(course(3, 90), scale.filter((s) => s.nogpa)), null)
})

test('gradeOf: เกรดที่เลือกไว้แต่ไม่มีในตารางแล้ว ถือว่ายังไม่ออกเกรด', () => {
  assert.equal(gradeOf(course(3, 90, 'A+'), scale), null)
})

test('termStats: GPA ถ่วงตามหน่วยกิต และแยกหน่วยกิตที่ยังไม่ออกเกรด', () => {
  // A(4)×3 + C(2)×1 = 14 / 4 = 3.5, อีก 3 หน่วยกิตยังไม่ออก
  const s = termStats(term('t', [course(3, 85), course(1, 62), course(3, null)]), scale)
  assert.equal(s.cr, 4)
  assert.equal(s.pts, 14)
  assert.equal(s.gpa, 3.5)
  assert.equal(s.pendCr, 3)
  assert.equal(s.allCr, 7)
})

test('termStats: S/U ไม่คิดเข้า GPA แต่นับในหน่วยกิตเทอม และ S นับเป็นหน่วยกิตที่ผ่าน', () => {
  const s = termStats(term('t', [course(3, 70), course(1, null, 'S'), course(2, null, 'U')]), scale)
  assert.equal(s.gpa, 3)
  assert.equal(s.cr, 3)
  assert.equal(s.passCr, 1)
  assert.equal(s.pendCr, 0)
  assert.equal(s.allCr, 6)
})

test('termStats: ไม่มีวิชาที่มีเกรดเลย GPA เป็น null', () => {
  assert.equal(termStats(term('t', [course(3, null)]), scale).gpa, null)
  assert.equal(termStats(term('t', [course(1, null, 'S')]), scale).gpa, null)
})

test('totals และ cumulative: GPAX ถ่วงตามหน่วยกิตรวมทุกเทอม', () => {
  const terms = [
    term('t1', [course(3, 85), course(3, 72)]), // A, B → 21 แต้ม / 6
    term('t2', [course(2, 55)]), // D+ → 3 แต้ม / 2
  ]
  const tot = totals(terms, scale)
  assert.equal(tot.cr, 8)
  assert.equal(tot.pts, 24)
  assert.equal(tot.gpax, 3)
  assert.equal(tot.subjects, 3)

  const rows = cumulative(terms, scale)
  assert.deepEqual(rows.map((r) => r.cumCr), [6, 8])
  assert.deepEqual(rows.map((r) => r.gpax), [3.5, 3])
})

test('gpaxUpTo: ข้ามเทอมทดลองก่อนหน้า แต่นับเทอมที่ดูอยู่แม้เป็นทดลอง', () => {
  const terms = [
    term('t1', [course(3, 85)]), // A
    term('t2', [course(3, 40)], 'draft'), // F แต่เป็นเทอมทดลอง
    term('t3', [course(3, 62)], 'draft'), // C
  ]
  assert.equal(gpaxUpTo(terms, 't1', scale), 4)
  assert.equal(gpaxUpTo(terms, 't2', scale), 2) // A + F
  assert.equal(gpaxUpTo(terms, 't3', scale), 3) // A + C, ไม่รวม t2
  assert.equal(gpaxUpTo(terms, 'missing', scale), null)
})

test('requiredAvg: แต้มเฉลี่ยที่วิชาที่เหลือต้องได้', () => {
  // มี 18 หน่วยกิต GPAX 3.00 อยากได้ 3.25 อีก 6 หน่วยกิตต้องเฉลี่ย 4.00
  assert.equal(requiredAvg(3.25, 18, 54, 6), 4)
  // ได้ตามเป้าอยู่แล้วพอดี / เกินเป้าแล้ว (ค่าติดลบ = ได้เกรดอะไรก็ถึง)
  assert.equal(requiredAvg(2.25, 18, 54, 6), 0)
  assert.equal(requiredAvg(2, 18, 54, 6), -1)
})

test('describeNeed: บอกเกรดต่ำสุดที่ถึงเป้า และกรณีถึงแล้ว/เป็นไปไม่ได้', () => {
  assert.equal(describeNeed(0, scale).level, 'ok')
  assert.equal(describeNeed(-1, scale).level, 'ok')

  const mid = describeNeed(3.2, scale)
  assert.equal(mid.level, 'ok')
  assert.equal(mid.grade.g, 'B+')

  const hard = describeNeed(4, scale)
  assert.equal(hard.level, 'warn')
  assert.equal(hard.grade.g, 'A')

  assert.equal(describeNeed(4.01, scale).level, 'no')
})

test('describeNeed: ทศนิยมเพี้ยนเล็กน้อยจากการคำนวณไม่ดันขึ้นไปเกรดถัดไป', () => {
  // เช่น (3.1 × 12 − 27) / 3 ได้ 3.4000000000000004 แต่ถ้าได้ 3.5000000000000004 ควรยังเป็น B+
  assert.equal(describeNeed(3.5 + 1e-12, scale).grade.g, 'B+')
  assert.equal(describeNeed(3 + 1e-12, scale).grade.g, 'B')
  assert.equal(describeNeed(4 + 1e-12, scale).level, 'warn')
})

test('withSpecial: เติม S/U ให้ข้อมูลเก่าที่ยังไม่มี', () => {
  const old = DEFAULT_SCALE.filter((s) => !s.nogpa).map((s) => ({ ...s }))
  const fixed = withSpecial(old)
  assert.deepEqual(fixed.filter((s) => s.nogpa).map((s) => s.g), ['S', 'U'])
})

test('withSpecial: เกรดชื่อ S/U ที่ผู้ใช้สร้างเองถูกแปลงเป็นเกรดไม่คิด GPA', () => {
  const custom = [{ g: 'A', min: 80, pt: 4 }, { g: 'S', min: 50, pt: 1 }]
  const fixed = withSpecial(custom)
  const s = fixed.find((x) => x.g === 'S')
  assert.equal(s.nogpa, true)
  assert.equal(fixed.filter((x) => x.g === 'S').length, 1)
  assert.ok(fixed.some((x) => x.g === 'U'))
})

test('withSpecial: ตารางที่ครบแล้วได้ object เดิมกลับมา (ไม่ทำให้ state เปลี่ยนโดยไม่จำเป็น)', () => {
  assert.equal(withSpecial(scale), scale)
})

test('toNum และ fmt', () => {
  assert.equal(toNum(''), null)
  assert.equal(toNum(null), null)
  assert.equal(toNum('abc'), null)
  assert.equal(toNum('3.5'), 3.5)
  assert.equal(toNum('0'), 0)
  assert.equal(fmt(3), '3.00')
  assert.equal(fmt(3.456, 1), '3.5')
  assert.equal(fmt(null), '–')
  assert.equal(fmt(NaN), '–')
})

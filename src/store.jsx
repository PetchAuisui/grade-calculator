import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { DEFAULT_SCALE, newTerm, withSpecial } from './lib/grade'
import { supabase } from './lib/supabase'
import { retryDelay } from './lib/retry'
import { useAuth } from './auth'

const KEY = 'gradecalc.v1'
const initial = () => ({ scale: structuredClone(DEFAULT_SCALE), terms: [newTerm('ปี 1 เทอม 1')] })
const valid = (s) => s && Array.isArray(s.terms) && Array.isArray(s.scale)
const normalize = (s) => ({ ...s, scale: withSpecial(s.scale) })
// state ที่ยังไม่เคยถูกแก้ (มีแค่เทอมเริ่มต้นที่ว่างเปล่า)
const isBlank = (s) =>
  s.terms.length === 0 ||
  (s.terms.length === 1 && s.terms[0].courses.every((c) => !c.name && c.score == null && c.grade === 'auto'))

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (valid(s)) return normalize(s)
  } catch {}
  return initial()
}

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ children }) {
  const { user, signOut } = useAuth()
  const [state, setState] = useState(load)
  // local = ไม่ได้ login, loading = กำลังดึงจากคลาวด์, saving, saved, error
  const [sync, setSync] = useState('local')
  const [loadTick, setLoadTick] = useState(0) // เพิ่มค่าเพื่อดึงจากคลาวด์ใหม่
  const [saveTick, setSaveTick] = useState(0) // เพิ่มค่าเพื่อเซฟขึ้นคลาวด์ใหม่
  const ready = useRef(false) // ดึงข้อมูลจากคลาวด์เสร็จแล้ว ถึงจะอนุญาตให้เซฟขึ้นไป
  const failures = useRef(0) // พังติดกันกี่ครั้งแล้ว ใช้กำหนดเวลารอก่อนลองใหม่
  const retryTimer = useRef(null)
  const saveSeq = useRef(0)
  const lastUser = useRef(undefined)
  const stateRef = useRef(state)
  stateRef.current = state
  const syncRef = useRef(sync)
  syncRef.current = sync

  // ลองใหม่: ยังดึงจากคลาวด์ไม่สำเร็จ -> ดึงใหม่, ดึงแล้วแต่เซฟพัง -> เซฟใหม่
  // (ใช้แค่ ref กับ setter จึงเรียกจาก timer หรือ event ที่ผูกไว้ตั้งแต่ render แรกได้)
  const retry = () => {
    clearTimeout(retryTimer.current)
    if (ready.current) setSaveTick((t) => t + 1)
    else setLoadTick((t) => t + 1)
  }
  const failed = () => {
    setSync('error')
    clearTimeout(retryTimer.current)
    retryTimer.current = setTimeout(retry, retryDelay(failures.current))
    failures.current += 1
  }
  const succeeded = () => {
    failures.current = 0
    clearTimeout(retryTimer.current)
  }

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  }, [state])

  // login แล้ว (หรือกดซิงก์อีกครั้ง/ถึงเวลาลองใหม่): ดึงข้อมูลจากคลาวด์มารวมกับในเครื่อง
  useEffect(() => {
    ready.current = false
    clearTimeout(retryTimer.current)
    if (lastUser.current !== user?.id) { failures.current = 0; lastUser.current = user?.id }
    if (!supabase || !user) { setSync('local'); return }
    let cancelled = false
    setSync('loading')
    ;(async () => {
      const { data, error } = await supabase.from('grade_data').select('data').eq('user_id', user.id).maybeSingle()
      if (cancelled) return
      if (error) { failed(); return }
      succeeded()
      const local = stateRef.current
      if (valid(data?.data)) {
        const remote = normalize(data.data)
        const same = JSON.stringify(remote) === JSON.stringify(local)
        if (!same && !isBlank(local) &&
            !confirm('พบข้อมูลทั้งในเครื่องนี้และบนคลาวด์\n\nOK = ใช้ข้อมูลบนคลาวด์ (ข้อมูลในเครื่องนี้จะถูกแทนที่)\nCancel = ใช้ข้อมูลในเครื่องนี้ (ข้อมูลบนคลาวด์จะถูกเขียนทับ)')) {
          // เก็บของเครื่องนี้ แล้วให้ effect เซฟขึ้นคลาวด์ด้านล่าง
        } else if (!same) {
          setState(remote)
        }
      }
      ready.current = true
      setSync('saving')
      // trigger เซฟครั้งแรก (ถ้าคลาวด์ว่างจะอัปโหลดข้อมูลในเครื่องขึ้นไป)
      setState((s) => ({ ...s }))
    })()
    return () => { cancelled = true }
  }, [user?.id, loadTick])

  // เซฟขึ้นคลาวด์แบบหน่วงเวลา
  useEffect(() => {
    if (!supabase || !user || !ready.current) return
    clearTimeout(retryTimer.current)
    setSync('saving')
    const seq = ++saveSeq.current
    const t = setTimeout(async () => {
      const { error } = await supabase.from('grade_data')
        .upsert({ user_id: user.id, data: state, updated_at: new Date().toISOString() })
      if (seq !== saveSeq.current) return // มีการเซฟที่ใหม่กว่าแล้ว ให้อันนั้นรายงานผลแทน
      if (error) failed()
      else { succeeded(); setSync('saved') }
    }, 800)
    return () => clearTimeout(t)
  }, [state, user?.id, saveTick])

  // ซิงก์พังอยู่แล้วเน็ตกลับมา หรือผู้ใช้กลับมาที่แท็บนี้: ลองใหม่ทันทีไม่ต้องรอ timer
  useEffect(() => {
    const again = () => { if (syncRef.current === 'error' && document.visibilityState === 'visible') retry() }
    window.addEventListener('online', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.removeEventListener('online', again)
      document.removeEventListener('visibilitychange', again)
      clearTimeout(retryTimer.current)
    }
  }, [])

  const api = {
    ...state,
    sync,
    // ปุ่ม "ซิงก์อีกครั้ง": ถ้าพังอยู่ลองส่วนที่พังใหม่ทันที ถ้าปกติดีให้ดึงข้อมูลล่าสุดจากคลาวด์ (เช่น แก้จากอีกเครื่อง)
    syncNow: () => {
      failures.current = 0
      if (syncRef.current === 'error') return retry()
      ready.current = false
      setLoadTick((t) => t + 1)
    },
    setAll: (s) => setState(normalize(s)),
    reset: () => setState(initial()),
    // ออกจากระบบแล้วล้างข้อมูลในเครื่อง กันคนอื่นที่ใช้เครื่องเดียวกันเห็น
    logout: async () => {
      ready.current = false
      clearTimeout(retryTimer.current)
      await signOut()
      setState(initial())
    },
    setScale: (scale) => setState((s) => ({ ...s, scale })),
    addTerm: () => {
      const t = newTerm(`เทอมที่ ${state.terms.length + 1}`)
      setState((s) => ({ ...s, terms: [...s.terms, t] }))
      return t.id
    },
    deleteTerm: (id) => setState((s) => ({ ...s, terms: s.terms.filter((t) => t.id !== id) })),
    updateTerm: (id, patch) =>
      setState((s) => ({ ...s, terms: s.terms.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  }
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RETRY_DELAYS, retryDelay } from '../src/lib/retry.js'

test('retryDelay: รอนานขึ้นทีละขั้นเมื่อพังติดกัน', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(retryDelay), [2000, 5000, 15000, 30000, 60000])
})

test('retryDelay: พังเกินจำนวนขั้นแล้วรอ 1 นาทีทุกครั้ง ไม่ยาวขึ้นเรื่อยๆ', () => {
  assert.equal(retryDelay(5), 60000)
  assert.equal(retryDelay(100), 60000)
})

test('retryDelay: ค่าแปลกๆ ได้ขั้นแรก', () => {
  assert.equal(retryDelay(-1), RETRY_DELAYS[0])
})

// หน่วงก่อนลองซิงก์ใหม่หลังพัง: 2 วิ, 5 วิ, 15 วิ, 30 วิ แล้ว 1 นาทีทุกครั้งต่อจากนั้น
export const RETRY_DELAYS = [2000, 5000, 15000, 30000, 60000]

// failures = จำนวนครั้งที่พังติดกันก่อนหน้านี้ (0 = เพิ่งพังครั้งแรก)
export const retryDelay = (failures) =>
  RETRY_DELAYS[Math.min(Math.max(failures, 0), RETRY_DELAYS.length - 1)]

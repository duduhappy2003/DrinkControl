// 时间相关工具

import dayjs from 'dayjs'
import weekOfYear from 'dayjs/plugin/weekOfYear'
import isoWeek from 'dayjs/plugin/isoWeek'
import 'dayjs/locale/zh-cn'

dayjs.locale('zh-cn')
dayjs.extend(weekOfYear)
dayjs.extend(isoWeek)

export { dayjs }

/**
 * 返回指定时间点所在"日"的起止时间戳
 */
export function dayRange(ts: number): [number, number] {
  const start = dayjs(ts).startOf('day').valueOf()
  const end = dayjs(ts).endOf('day').valueOf()
  return [start, end]
}

/**
 * 返回指定时间点所在"周"的起止时间戳
 * @param weekStartsOn 0=周日, 1=周一
 */
export function weekRange(ts: number, weekStartsOn: 0 | 1 = 1): [number, number] {
  const d = dayjs(ts)
  const dow = d.day() // 0=Sun ... 6=Sat
  const offset = (dow - weekStartsOn + 7) % 7
  const start = d.subtract(offset, 'day').startOf('day').valueOf()
  const end = dayjs(start).add(6, 'day').endOf('day').valueOf()
  return [start, end]
}

/**
 * 返回指定时间点所在"月"的起止时间戳
 */
export function monthRange(ts: number): [number, number] {
  return [dayjs(ts).startOf('month').valueOf(), dayjs(ts).endOf('month').valueOf()]
}

export function yearRange(ts: number): [number, number] {
  return [dayjs(ts).startOf('year').valueOf(), dayjs(ts).endOf('year').valueOf()]
}

export function fmtDate(ts: number): string {
  return dayjs(ts).format('YYYY-MM-DD')
}

export function fmtTime(ts: number): string {
  return dayjs(ts).format('HH:mm')
}

export function fmtDateTime(ts: number): string {
  return dayjs(ts).format('MM-DD HH:mm')
}

export function fmtRelative(ts: number): string {
  const now = Date.now()
  const diff = now - ts
  const min = 60 * 1000
  const hour = 60 * min
  const day = 24 * hour
  if (diff < min) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / min)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  return fmtDate(ts)
}

// 饮酒相关计算工具

import type { Drink, DrinkSnapshot, Entry, EntryView } from '@/types'

// 乙醇密度 g/ml
export const ETHANOL_DENSITY = 0.789

/**
 * 计算纯酒精克数
 */
export function pureAlcoholGrams(volumeMl: number, abv: number): number {
  return volumeMl * abv * ETHANOL_DENSITY
}

/**
 * 计算标准单位数
 * @param unitDefinitionG 一个标准单位对应多少克纯酒精（WHO=10, UK=8, US=14）
 */
export function standardUnits(volumeMl: number, abv: number, unitDefinitionG: number): number {
  return pureAlcoholGrams(volumeMl, abv) / unitDefinitionG
}

/**
 * 计算热量（kcal）
 */
export function kcal(volumeMl: number, kcalPer100ml: number): number {
  return (volumeMl * kcalPer100ml) / 100
}

/**
 * 把 Drink 转成不可变快照，供 Entry 引用
 */
export function drinkToSnapshot(drink: Drink): DrinkSnapshot {
  return {
    name: drink.name,
    category: drink.category,
    abv: drink.abv,
    kcal_per_100ml: drink.kcal_per_100ml,
  }
}

/**
 * 把 Entry + 用户设置合成含计算字段的 View
 */
export function toEntryView(entry: Entry, unitDefinitionG: number): EntryView {
  const g = pureAlcoholGrams(entry.volume_ml, entry.drink_snapshot.abv)
  return {
    ...entry,
    pure_alcohol_g: g,
    standard_units: g / unitDefinitionG,
    kcal: kcal(entry.volume_ml, entry.drink_snapshot.kcal_per_100ml),
  }
}

/**
 * 数字格式化：保留 1 位小数，去除多余 0
 */
export function fmtUnits(n: number): string {
  return n.toFixed(1).replace(/\.0$/, '')
}

/**
 * 热量：整数
 */
export function fmtKcal(n: number): string {
  return Math.round(n).toString()
}

/**
 * 金额：保留 2 位（有小数）或整数（无小数），带货币符号可选
 */
export function fmtMoney(n: number, currency = 'CNY'): string {
  const symbol = currencySymbol(currency)
  const s = Number.isInteger(n) ? n.toString() : n.toFixed(2)
  return `${symbol}${s}`
}

export function currencySymbol(code: string): string {
  const map: Record<string, string> = {
    CNY: '¥',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
  }
  return map[code] ?? code + ' '
}

export function categoryLabel(cat: string): string {
  const map: Record<string, string> = {
    beer: '啤酒',
    wine: '葡萄酒',
    spirit: '烈酒',
    cocktail: '鸡尾酒',
    sake: '清酒 / 梅酒',
    other: '其他',
  }
  return map[cat] ?? cat
}

export function categoryEmoji(cat: string): string {
  const map: Record<string, string> = {
    beer: '🍺',
    wine: '🍷',
    spirit: '🥃',
    cocktail: '🍸',
    sake: '🍶',
    other: '🥤',
  }
  return map[cat] ?? '🥤'
}

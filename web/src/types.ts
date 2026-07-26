// 全局类型定义

export type DrinkCategory = 'beer' | 'wine' | 'spirit' | 'cocktail' | 'sake' | 'other'

export interface Drink {
  id: string
  user_id: string | null // null = 内置饮品
  name: string
  category: DrinkCategory
  abv: number // 0.0–1.0，例如 5% = 0.05
  default_volume_ml: number
  kcal_per_100ml: number
  default_price: number | null
  icon: string | null
  is_favorite: number // 0 / 1
  sort_order: number
  created_at: number
  updated_at: number
  deleted_at: number | null
}

export interface DrinkSnapshot {
  name: string
  category: DrinkCategory
  abv: number
  kcal_per_100ml: number
}

export interface Entry {
  id: string
  user_id: string | null
  drink_id: string
  drink_snapshot: DrinkSnapshot
  volume_ml: number
  price: number | null
  consumed_at: number
  note: string | null
  created_at: number
  updated_at: number
  deleted_at: number | null
}

export type Guideline = 'who' | 'cn' | 'uk' | 'us' | 'custom'
export type Theme = 'auto' | 'light' | 'dark'

export interface Settings {
  user_id: string // 未登录时使用固定值 'local'
  unit_definition_g: number // 10 / 8 / 14
  daily_limit_units: number | null
  weekly_limit_units: number | null
  guideline: Guideline
  currency: string
  week_starts_on: 0 | 1
  theme: Theme
  updated_at: number
}

// 一条记录经过计算后的展示视图
export interface EntryView extends Entry {
  pure_alcohol_g: number
  standard_units: number
  kcal: number
}

// 时间维度
export type TimeGrain = 'day' | 'week' | 'month' | 'year'

// 三大指标
export type MetricKey = 'units' | 'kcal' | 'cost'

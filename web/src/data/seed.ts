// 内置饮品 seed 数据
// 数据来源：常见流通规格典型值，非精确营养测量

import type { Drink } from '@/types'

type SeedDrink = Omit<
  Drink,
  'id' | 'user_id' | 'is_favorite' | 'sort_order' | 'created_at' | 'updated_at' | 'deleted_at'
>

export const BUILTIN_DRINKS: SeedDrink[] = [
  // 啤酒
  { name: '青岛啤酒', category: 'beer', abv: 0.045, default_volume_ml: 330, kcal_per_100ml: 42, default_price: 6, icon: '🍺' },
  { name: '雪花啤酒', category: 'beer', abv: 0.036, default_volume_ml: 330, kcal_per_100ml: 38, default_price: 5, icon: '🍺' },
  { name: '百威', category: 'beer', abv: 0.05, default_volume_ml: 330, kcal_per_100ml: 43, default_price: 8, icon: '🍺' },
  { name: '精酿 IPA', category: 'beer', abv: 0.065, default_volume_ml: 330, kcal_per_100ml: 65, default_price: 25, icon: '🍺' },
  { name: '精酿世涛', category: 'beer', abv: 0.07, default_volume_ml: 330, kcal_per_100ml: 70, default_price: 28, icon: '🍺' },
  { name: '啤酒 (大瓶)', category: 'beer', abv: 0.045, default_volume_ml: 500, kcal_per_100ml: 42, default_price: 8, icon: '🍺' },

  // 葡萄酒
  { name: '干红葡萄酒', category: 'wine', abv: 0.13, default_volume_ml: 150, kcal_per_100ml: 85, default_price: null, icon: '🍷' },
  { name: '干白葡萄酒', category: 'wine', abv: 0.12, default_volume_ml: 150, kcal_per_100ml: 82, default_price: null, icon: '🥂' },
  { name: '起泡酒 / 香槟', category: 'wine', abv: 0.12, default_volume_ml: 150, kcal_per_100ml: 80, default_price: null, icon: '🥂' },

  // 烈酒
  { name: '威士忌', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 250, default_price: null, icon: '🥃' },
  { name: '白兰地', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 250, default_price: null, icon: '🥃' },
  { name: '伏特加', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 230, default_price: null, icon: '🥃' },
  { name: '金酒', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 230, default_price: null, icon: '🥃' },
  { name: '朗姆酒', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 230, default_price: null, icon: '🥃' },
  { name: '龙舌兰', category: 'spirit', abv: 0.4, default_volume_ml: 30, kcal_per_100ml: 230, default_price: null, icon: '🥃' },
  { name: '白酒 42 度', category: 'spirit', abv: 0.42, default_volume_ml: 15, kcal_per_100ml: 280, default_price: null, icon: '🥃' },
  { name: '白酒 52 度', category: 'spirit', abv: 0.52, default_volume_ml: 15, kcal_per_100ml: 320, default_price: null, icon: '🥃' },

  // 鸡尾酒
  { name: 'Mojito', category: 'cocktail', abv: 0.1, default_volume_ml: 200, kcal_per_100ml: 120, default_price: null, icon: '🍹' },
  { name: 'Margarita', category: 'cocktail', abv: 0.15, default_volume_ml: 150, kcal_per_100ml: 200, default_price: null, icon: '🍸' },
  { name: 'Old Fashioned', category: 'cocktail', abv: 0.35, default_volume_ml: 60, kcal_per_100ml: 220, default_price: null, icon: '🥃' },
  { name: 'Negroni', category: 'cocktail', abv: 0.24, default_volume_ml: 90, kcal_per_100ml: 200, default_price: null, icon: '🍸' },

  // 清酒 / 梅酒
  { name: '清酒', category: 'sake', abv: 0.15, default_volume_ml: 180, kcal_per_100ml: 100, default_price: null, icon: '🍶' },
  { name: '梅酒', category: 'sake', abv: 0.12, default_volume_ml: 60, kcal_per_100ml: 155, default_price: null, icon: '🍶' },
]

import type { GroceryStockStatus } from '../../lib/database.types'

export type StockStatus = GroceryStockStatus

export type GroceryProduct = {
  id: string
  name: string
  unit: string
  price: number
  stock: StockStatus
  category: string
  image: string
  supplier: string
  nutritionNote: string
}


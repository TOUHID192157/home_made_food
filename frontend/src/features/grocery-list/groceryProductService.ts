import type { GroceryProduct } from './groceryData'
import { apiRequest } from '../../lib/api'

export async function fetchGroceryProducts(): Promise<GroceryProduct[]> {
  return apiRequest<GroceryProduct[]>('/catalog/groceries')
}

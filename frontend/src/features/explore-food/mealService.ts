import type { Meal } from './foodData'
import { apiRequest } from '../../lib/api'

export async function fetchMeals(): Promise<Meal[]> {
  return apiRequest<Meal[]>('/catalog/meals')
}

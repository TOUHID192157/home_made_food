import type { Ingredient } from '../grocery-list/types'

export type Meal = {
  id: string
  title: string
  chef: string
  price: number
  rating: number
  image: string
  tag: string
  description: string
  ingredients: Ingredient[]
  calories: number
  protein: number
  allergens: string
  category: 'Comfort food' | 'Vegetarian' | 'Rice dishes'
  dietary: string[]
  availability: 'Available now' | 'Pre-order'
  nearby: boolean
}

export const quickFilters = ['All food', 'Vegetarian', 'Comfort food', 'High protein', 'Under ৳10', 'Delivers nearby'] as const
export type QuickFilter = typeof quickFilters[number]

export const exploreFilterOptions = {
  Category: ['All categories', 'Comfort food', 'Vegetarian', 'Rice dishes'],
  'Price range': ['Any price', 'Under ৳10', '৳10–৳15', 'Over ৳15'],
  'Dietary preference': ['Any preference', 'Vegetarian', 'High protein'],
  'Available today': ['Available now', 'Pre-order', 'All availability'],
} as const

export type Ingredient = {
  name: string
  quantity: number
  unit: string
}

export type GroceryItem = Ingredient & {
  id: string
  checked: boolean
}

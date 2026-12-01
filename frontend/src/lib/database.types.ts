export type MealCategory = 'Comfort food' | 'Vegetarian' | 'Rice dishes'
export type MealAvailability = 'Available now' | 'Pre-order'
export type GroceryStockStatus = 'In stock' | 'Only 5 left' | 'Only 4 left' | 'Only 3 left' | 'Only 6 left' | 'Unavailable'

type TableDefinition<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      user_profiles: TableDefinition<{
        user_id: string
        display_name: string
        role: 'customer' | 'chef' | 'supplier' | 'delivery' | 'admin'
        status: 'active' | 'pending' | 'suspended'
        phone: string | null
        avatar_url: string | null
        created_at: string
        updated_at: string
      }, {
        user_id: string
        display_name: string
        role?: 'customer'
        status?: 'active'
        phone?: string | null
        avatar_url?: string | null
        created_at?: string
        updated_at?: string
      }, {
        display_name?: string
        phone?: string | null
        avatar_url?: string | null
        updated_at?: string
      }>
      meals: TableDefinition<{
        id: string
        slug: string
        title: string
        chef: string
        price: number
        rating: number
        image_url: string
        tag: string
        description: string
        calories: number
        protein: number
        allergens: string
        category: MealCategory
        dietary: string[]
        availability: MealAvailability
        nearby: boolean
        created_at: string
        updated_at: string
      }, {
        id?: string
        slug: string
        title: string
        chef: string
        price: number
        rating: number
        image_url: string
        tag: string
        description: string
        calories: number
        protein: number
        allergens: string
        category: MealCategory
        dietary?: string[]
        availability: MealAvailability
        nearby: boolean
        created_at?: string
        updated_at?: string
      }, {
        id?: string
        slug?: string
        title?: string
        chef?: string
        price?: number
        rating?: number
        image_url?: string
        tag?: string
        description?: string
        calories?: number
        protein?: number
        allergens?: string
        category?: MealCategory
        dietary?: string[]
        availability?: MealAvailability
        nearby?: boolean
        created_at?: string
        updated_at?: string
      }>
      meal_ingredients: TableDefinition<{
        meal_id: string
        sort_order: number
        name: string
        quantity: number
        unit: string
        created_at: string
        updated_at: string
      }, {
        meal_id: string
        sort_order: number
        name: string
        quantity: number
        unit: string
        created_at?: string
        updated_at?: string
      }, {
        meal_id?: string
        sort_order?: number
        name?: string
        quantity?: number
        unit?: string
        created_at?: string
        updated_at?: string
      }>
      grocery_products: TableDefinition<{
        id: string
        slug: string
        name: string
        unit: string
        price: number
        stock_status: GroceryStockStatus
        category: string
        image_url: string
        supplier: string
        nutrition_note: string
        created_at: string
        updated_at: string
      }, {
        id?: string
        slug: string
        name: string
        unit: string
        price: number
        stock_status: GroceryStockStatus
        category: string
        image_url: string
        supplier: string
        nutrition_note: string
        created_at?: string
        updated_at?: string
      }, {
        id?: string
        slug?: string
        name?: string
        unit?: string
        price?: number
        stock_status?: GroceryStockStatus
        category?: string
        image_url?: string
        supplier?: string
        nutrition_note?: string
        created_at?: string
        updated_at?: string
      }>
      grocery_list_items: TableDefinition<{
        id: string
        user_id: string
        name: string
        quantity: number
        unit: string
        checked: boolean
        created_at: string
        updated_at: string
      }, {
        id?: string
        user_id?: string
        name: string
        quantity: number
        unit: string
        checked?: boolean
        created_at?: string
        updated_at?: string
      }, {
        id?: string
        user_id?: string
        name?: string
        quantity?: number
        unit?: string
        checked?: boolean
        created_at?: string
        updated_at?: string
      }>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

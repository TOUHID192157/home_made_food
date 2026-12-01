import { useEffect, useMemo, useState } from 'react'
import { exploreFilterOptions, quickFilters, type Meal, type QuickFilter } from './foodData'
import { fetchMeals } from './mealService'
import type { Ingredient } from '../grocery-list/types'

type ExploreFoodPageProps = {
  onAddIngredients: (ingredients: Ingredient[], mealName: string) => void
}

type MealCardData = Meal & { key: string }

function FoodCard({ meal, onDetails }: { meal: MealCardData; onDetails: (meal: Meal) => void }) {
  const [saved, setSaved] = useState(false)

  return (
    <article className="food-card">
      <div className="food-image">
        <img src={meal.image} alt={meal.title} loading="lazy" />
        <span>{meal.tag}</span>
        <button
          className={`favorite-button${saved ? ' saved' : ''}`}
          aria-label={`${saved ? 'Remove' : 'Save'} ${meal.title}${saved ? ' from' : ' to'} favorites`}
          aria-pressed={saved}
          title={saved ? 'Remove from favorites' : 'Save to favorites'}
          onClick={() => setSaved((isSaved) => !isSaved)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z" /></svg>
        </button>
      </div>
      <div className="food-body">
        <div className="rating">★ {meal.rating.toFixed(1)}</div>
        <h2 className="card-title">{meal.title}</h2>
        <p className="muted">by {meal.chef} · Serves 1</p>
        <p className="nutrition-inline">{meal.calories} kcal · {meal.protein} g protein · Allergens: {meal.allergens}</p>
        <div className="dietary-warning compact general-warning">
          <span className="warning-icon" aria-hidden="true">i</span>
          <div><b>Check nutrition details</b><span>Dietary tags are preferences, not confirmation of medical suitability.</span></div>
          <button className="text-link" onClick={() => onDetails(meal)}>View details</button>
        </div>
        <div className="card-foot"><strong>৳{meal.price.toFixed(2)}</strong><button className="button secondary" onClick={() => onDetails(meal)}>View details</button></div>
      </div>
    </article>
  )
}

function MealDetailsDialog({ meal, onClose, onAddIngredients }: {
  meal: Meal
  onClose: () => void
  onAddIngredients: (ingredients: Ingredient[], mealName: string) => void
}) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="meal-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="meal-detail-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close meal details">×</button>
        <img className="dialog-food-image" src={meal.image} alt={meal.title} />
        <div className="dialog-body">
          <div className="detail-meta"><span>★ {meal.rating.toFixed(1)}</span><span>{meal.availability}</span></div>
          <span className="eyebrow">Prepared by {meal.chef}</span>
          <h2 id="meal-detail-title">{meal.title}</h2>
          <p className="description">{meal.description}</p>
          <div className="detail-facts"><div><span>Price</span><strong>৳{meal.price.toFixed(2)}</strong></div><div><span>Nutrition</span><strong>{meal.calories} kcal · {meal.protein} g protein</strong></div></div>
          <section className="detail-ingredients"><h3>Chef-declared ingredients</h3><ul>{meal.ingredients.map((item) => <li key={item.name}>{item.name} <span>{item.quantity} {item.unit}</span></li>)}</ul></section>
          <p className="allergen-note"><strong>Allergen information:</strong> {meal.allergens}. Review the listing and contact the chef if you need more information.</p>
          <p className="medical-note">Food and nutrition details are illustrative and are not medical advice.</p>
          <button className="button primary" onClick={() => { onAddIngredients(meal.ingredients, meal.title); onClose() }}>Add ingredients to grocery list</button>
        </div>
      </section>
    </div>
  )
}

export function ExploreFoodPage({ onAddIngredients }: ExploreFoodPageProps) {
  const [meals, setMeals] = useState<Meal[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [query, setQuery] = useState('')
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('All food')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [sort, setSort] = useState('Recommended')
  const [visible, setVisible] = useState(6)
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null)

  useEffect(() => {
    let active = true

    void fetchMeals()
      .then((loadedMeals) => {
        if (active) setMeals(loadedMeals)
      })
      .catch(() => {
        if (active) {
          setMeals([])
          setLoadError(true)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [retryCount])

  const allMeals: MealCardData[] = useMemo(
    () => meals.map((meal) => ({ ...meal, key: meal.id })),
    [meals],
  )
  const filteredMeals = useMemo(() => allMeals
    .filter((meal) => {
      const normalizedQuery = query.trim().toLowerCase()
      return !normalizedQuery || `${meal.title} ${meal.chef}`.toLowerCase().includes(normalizedQuery)
    })
    .filter((meal) => {
      if (quickFilter === 'All food') return true
      if (quickFilter === 'Vegetarian') return meal.dietary.includes('Vegetarian')
      if (quickFilter === 'Comfort food') return meal.category === 'Comfort food'
      if (quickFilter === 'High protein') return meal.dietary.includes('High protein')
      if (quickFilter === 'Under ৳10') return meal.price < 10
      return meal.nearby
    })
    .filter((meal) => {
      const category = filters.Category
      if (category && category !== 'All categories' && meal.category !== category) return false
      const price = filters['Price range']
      if (price === 'Under ৳10' && meal.price >= 10) return false
      if (price === '৳10–৳15' && (meal.price < 10 || meal.price > 15)) return false
      if (price === 'Over ৳15' && meal.price <= 15) return false
      const dietary = filters['Dietary preference']
      if (dietary && dietary !== 'Any preference' && !meal.dietary.includes(dietary)) return false
      const availability = filters['Available today']
      if (availability === 'Available now' && meal.availability !== 'Available now') return false
      if (availability === 'Pre-order' && meal.availability !== 'Pre-order') return false
      return true
    })
    .sort((first, second) => {
      if (sort === 'Price: Low to high') return first.price - second.price
      if (sort === 'Top rated') return second.rating - first.rating
      return 0
    }), [allMeals, filters, query, quickFilter, sort])

  function changeFilter(group: string, option: string) {
    setFilters((current) => ({ ...current, [group]: option }))
    setVisible(6)
  }

  function clearFilters() {
    setQuery('')
    setQuickFilter('All food')
    setFilters({})
    setSort('Recommended')
    setVisible(6)
  }

  function retryMealLoad() {
    setLoading(true)
    setLoadError(false)
    setRetryCount((count) => count + 1)
  }

  return (
    <main className="page explore-page">
      <div className="page-intro">
        <div><span className="eyebrow">Explore</span><h1 className="page-title">Food that feels like home</h1><p>Browse meals prepared by local home chefs. Dietary tags reflect preferences, not medical suitability.</p></div>
        <span className="result-count">{loading ? 'Loading meals…' : loadError ? 'Meals unavailable' : `${filteredMeals.length} meals available`}</span>
      </div>

      <div className="filter-bar explore-filter-bar">
        <label className="search-field"><span className="search-symbol" aria-hidden="true">⌕</span><input aria-label="Search food by meal or chef" placeholder="Search by food or chef" value={query} onChange={(event) => { setQuery(event.target.value); setVisible(6) }} />{query && <button className="clear-search" onClick={() => { setQuery(''); setVisible(6) }} aria-label="Clear search">×</button>}</label>
        {Object.entries(exploreFilterOptions).map(([group, options]) => <label className="explore-filter" key={group}><span className="visually-hidden">{group}</span><select aria-label={group} value={filters[group] ?? options[0]} onChange={(event) => changeFilter(group, event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
        <label className="sort-control"><span>Sort</span><select value={sort} aria-label="Sort meals" onChange={(event) => { setSort(event.target.value); setVisible(6) }}><option>Recommended</option><option>Price: Low to high</option><option>Top rated</option></select></label>
      </div>

      <div className="chip-row explore-chip-row">{quickFilters.map((filter) => <button className={`chip ${quickFilter === filter ? 'active' : ''}`} onClick={() => { setQuickFilter(filter); setVisible(6) }} key={filter}>{filter}</button>)}{(quickFilter !== 'All food' || Object.values(filters).some((value) => value && !['All categories', 'Any price', 'Any preference', 'All availability'].includes(value))) && <button className="clear-filters" onClick={clearFilters}>Clear filters</button>}</div>

      {loading ? <div className="catalog-state" role="status"><span className="catalog-spinner" aria-hidden="true" /><p>Loading meals…</p></div>
        : loadError ? <div className="catalog-state catalog-error" role="alert"><h2>We couldn’t load meals</h2><p>Check your connection and try again.</p><button className="button secondary" onClick={retryMealLoad}>Retry</button></div>
          : meals.length === 0 ? <div className="catalog-state"><h2>No meals available yet</h2><p>Check back later for meals from local home chefs.</p></div>
            : filteredMeals.length ? <>
        <div className="food-grid">{filteredMeals.slice(0, visible).map((meal) => <FoodCard key={meal.key} meal={meal} onDetails={setSelectedMeal} />)}</div>
        <div className="center load-more-wrap">{visible < filteredMeals.length ? <button className="button secondary" onClick={() => setVisible((count) => Math.min(count + 3, filteredMeals.length))}>Load more meals ({filteredMeals.length - visible} remaining)</button> : <span className="all-results">All matching meals are shown.</span>}</div>
      </> : <div className="empty-state"><span className="empty-search-icon" aria-hidden="true">⌕</span><h2>No meals match your search</h2><p>Try changing your search or choosing a different filter.</p><button className="button secondary" onClick={clearFilters}>Clear filters</button></div>}

      {selectedMeal && <MealDetailsDialog meal={selectedMeal} onClose={() => setSelectedMeal(null)} onAddIngredients={onAddIngredients} />}
    </main>
  )
}

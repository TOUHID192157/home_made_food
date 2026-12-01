import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { apiRequest } from '../../../lib/api'
import { fetchMeals } from '../../explore-food/mealService'
import type { Meal } from '../../explore-food/foodData'
import { fetchGroceryProducts } from '../../grocery-list/groceryProductService'
import type { Ingredient, GroceryItem } from '../../grocery-list/types'
import type { GroceryProduct } from '../../grocery-list/groceryData'
import { GroceryListPage } from '../../grocery-list/GroceryListPage'
import { useWorkspace } from '../WorkspaceContext'
import { PortalAction, PortalEmpty, PortalHeader, PortalPanel, PortalStats, StatusPill } from '../PortalElements'

type CustomerPortalProps = {
  page: string
  query: string
  displayName: string
  email: string
  onNavigate: (page: string) => void
  onSearch: (value: string) => void
  onNotice: (message: string) => void
}

type CustomerSubpage = 'none' | 'meal-details' | 'nutrition-details' | 'customize' | 'cart' | 'checkout' | 'tracking' | 'custom-request' | 'grocery-details' | 'diet-setup'

const deliveryFee = 2.5
const serviceFee = 0.8
const mealSteps = ['Order placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Delivered']

function currency(value: number) { return `৳${value.toFixed(2)}` }

export function CustomerPortal({ page, query, displayName, email, onNavigate, onSearch, onNotice }: CustomerPortalProps) {
  const { data, setData } = useWorkspace()
  const [meals, setMeals] = useState<Meal[]>([])
  const [products, setProducts] = useState<GroceryProduct[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [subpage, setSubpage] = useState<CustomerSubpage>('none')
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<GroceryProduct | null>(null)
  const [spice, setSpice] = useState('Medium')
  const [oil, setOil] = useState('Regular')
  const [substitution, setSubstitution] = useState(false)
  const [instructions, setInstructions] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState(data.customerProfile.address)
  const [deliveryTime, setDeliveryTime] = useState('soon')
  const [payment, setPayment] = useState('demo_card')
  const [promo, setPromo] = useState('')
  const [promoApplied, setPromoApplied] = useState(false)
  const [statusIndex, setStatusIndex] = useState(0)
  const [activeOrderId, setActiveOrderId] = useState(data.customerOrders[0]?.id ?? '')
  const [ordersTab, setOrdersTab] = useState('Active')
  const [favorites, setFavorites] = useState<string[]>(data.customerFavorites)
  const [dietPrefs, setDietPrefs] = useState(data.dietPreferences)
  const [profile, setProfile] = useState({ ...data.customerProfile, name: displayName, email })
  const [mealSearch, setMealSearch] = useState('')
  const [mealCategory, setMealCategory] = useState('All')
  const [sort, setSort] = useState('Recommended')
  const [listItems, setListItems] = useState<GroceryItem[]>(() => {
    try { const saved = localStorage.getItem('home-made-food-grocery-list'); if (saved) { const parsed: unknown = JSON.parse(saved); if (Array.isArray(parsed)) return parsed.filter((item): item is GroceryItem => typeof item?.id === 'string' && typeof item?.name === 'string' && typeof item?.quantity === 'number' && item.quantity > 0 && typeof item?.unit === 'string' && typeof item?.checked === 'boolean') } } catch { /* keep a fresh list for invalid browser data */ }
    return []
  })
  const marketplaceReady = useRef(false)

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest<typeof data.customerCart>('/marketplace/cart'),
      apiRequest<GroceryItem[]>('/marketplace/grocery-list'),
      apiRequest<typeof data.customerOrders>('/marketplace/orders'),
      apiRequest<string[]>('/marketplace/favorites'),
      apiRequest<typeof profile>('/marketplace/profile'),
      apiRequest<typeof dietPrefs>('/marketplace/diet-preferences'),
      apiRequest<typeof data.subscriptions>('/marketplace/subscriptions'),
    ]).then(([cart, groceryList, orders, savedFavorites, savedProfile, savedDiet, subscriptions]) => {
      if (!active) return
      setData((current) => ({ ...current, customerCart: cart, customerOrders: orders, subscriptions, customerProfile: savedProfile, dietPreferences: savedDiet }))
      setListItems(groceryList)
      setFavorites(savedFavorites)
      setProfile(savedProfile)
      setDietPrefs(savedDiet)
      marketplaceReady.current = true
    }).catch(() => { if (active) marketplaceReady.current = true })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!marketplaceReady.current) return
    const timer = window.setTimeout(() => {
      const items = data.customerCart.map((item) => ({ kind: item.kind, item_id: item.id.slice(item.kind.length + 1), quantity: item.quantity, customization: item.customization ?? {} }))
      void apiRequest('/marketplace/cart', { method: 'PUT', body: JSON.stringify(items) }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not save cart.'))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [data.customerCart, onNotice])

  useEffect(() => {
    if (!marketplaceReady.current) return
    const timer = window.setTimeout(() => {
      const items = listItems.map(({ name, quantity, unit, checked }) => ({ name, quantity, unit, checked }))
      void apiRequest('/marketplace/grocery-list', { method: 'PUT', body: JSON.stringify(items) }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not save grocery list.'))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [listItems, onNotice])
  const normalizedQuery = query.trim().toLowerCase()

  useEffect(() => {
    try { localStorage.setItem('home-made-food-grocery-list', JSON.stringify(listItems)) } catch { /* list remains available until this page closes */ }
  }, [listItems])

  useEffect(() => {
    let active = true
    Promise.all([fetchMeals(), fetchGroceryProducts()])
      .then(([loadedMeals, loadedProducts]) => { if (active) { setMeals(loadedMeals); setProducts(loadedProducts) } })
      .catch(() => { if (active) setCatalogError(true) })
      .finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [retry])

  const categories = useMemo(() => ['All', ...new Set(meals.map((meal) => meal.category))], [meals])
  const visibleMeals = useMemo(() => meals.filter((meal) => (mealCategory === 'All' || meal.category === mealCategory)
    && `${meal.title} ${meal.chef} ${meal.dietary.join(' ')}`.toLowerCase().includes(mealSearch.trim().toLowerCase())
    && (!normalizedQuery || `${meal.title} ${meal.chef}`.toLowerCase().includes(normalizedQuery)))
    .sort((a, b) => sort === 'Price: Low to high' ? a.price - b.price : sort === 'Top rated' ? b.rating - a.rating : 0),
  [meals, mealCategory, mealSearch, normalizedQuery, sort])
  const filteredProducts = products.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(normalizedQuery))
  const subtotal = data.customerCart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const discount = promoApplied ? Math.min(2, subtotal) : 0
  const orderTotal = Math.max(0, subtotal + deliveryFee + serviceFee - discount)
  const activeOrder = data.customerOrders.find((order) => order.id === activeOrderId) ?? data.customerOrders[0]

  function openMeal(meal: Meal) { setSelectedMeal(meal); setSubpage('meal-details') }
  function addMealToCart(meal: Meal) {
    const itemId = `meal:${meal.id}`
    const currentPrice = meal.price + (substitution ? 1.5 : 0)
    setData((current) => ({ ...current, customerCart: current.customerCart.some((item) => item.id === itemId)
      ? current.customerCart.map((item) => item.id === itemId ? { ...item, quantity: item.quantity + 1, price: currentPrice } : item)
      : [...current.customerCart, { id: itemId, kind: 'meal', name: meal.title, price: currentPrice, unit: 'serving', quantity: 1, chef: meal.chef, customization: { spice, oil, substitution, instructions } }] }))
    setSubpage('cart')
  }
  function quickAddMeal(meal: Meal) {
    const itemId = `meal:${meal.id}`
    setData((current) => ({ ...current, customerCart: current.customerCart.some((item) => item.id === itemId)
      ? current.customerCart.map((item) => item.id === itemId ? { ...item, quantity: item.quantity + 1 } : item)
      : [...current.customerCart, { id: itemId, kind: 'meal', name: meal.title, price: meal.price, unit: 'serving', quantity: 1, chef: meal.chef, customization: { spice: 'Medium', oil: 'Regular', substitution: false, instructions: '' } }] }))
    setSubpage('cart')
    onNotice(`${meal.title} added to your cart.`)
  }
  function addProductToCart(product: GroceryProduct) {
    setData((current) => ({ ...current, customerCart: current.customerCart.some((item) => item.id === `grocery:${product.id}`)
      ? current.customerCart.map((item) => item.id === `grocery:${product.id}` ? { ...item, quantity: item.quantity + 1 } : item)
      : [...current.customerCart, { id: `grocery:${product.id}`, kind: 'grocery', name: product.name, price: product.price, unit: product.unit, quantity: 1 }] }))
    setSelectedProduct(null); setSubpage('cart')
  }
  function changeCartQuantity(id: string, amount: number) {
    setData((current) => ({ ...current, customerCart: current.customerCart.map((item) => item.id === id ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0) }))
  }
  function addIngredients(ingredients: Ingredient[], mealName: string) {
    setListItems((current) => {
      const next = [...current]
      ingredients.forEach((ingredient) => {
        const index = next.findIndex((item) => item.name.toLowerCase() === ingredient.name.toLowerCase() && item.unit === ingredient.unit)
        if (index >= 0) next[index] = { ...next[index], quantity: next[index].quantity + ingredient.quantity, checked: false }
        else next.push({ ...ingredient, id: crypto.randomUUID(), checked: false })
      })
      return next
    })
    onNotice(`Ingredients for ${mealName} added to your grocery list.`)
  }
  function addManualItem(name: string) {
    const clean = name.trim(); if (!clean) return
    setListItems((current) => {
      const found = current.find((item) => item.name.toLowerCase() === clean.toLowerCase() && item.unit === 'item')
      return found ? current.map((item) => item.id === found.id ? { ...item, quantity: item.quantity + 1, checked: false } : item) : [...current, { id: crypto.randomUUID(), name: clean, quantity: 1, unit: 'item', checked: false }]
    })
    onNotice(`${clean} added to your grocery list.`)
  }
  function applyPromo() {
    if (promo.trim().toUpperCase() === 'WELCOME10') { setPromoApplied(true); onNotice('Promo applied: ৳2.00 off.') }
    else { setPromoApplied(false); onNotice('That promo code is not valid.') }
  }
  async function saveCustomerProfile() {
    const saved = await apiRequest<typeof profile>('/marketplace/profile', { method: 'PUT', body: JSON.stringify(profile) })
    setProfile(saved)
    setData((current) => ({ ...current, customerProfile: saved }))
  }
  async function saveDietPreferences() {
    const saved = await apiRequest<typeof dietPrefs>('/marketplace/diet-preferences', { method: 'PUT', body: JSON.stringify(dietPrefs) })
    setDietPrefs(saved)
    setData((current) => ({ ...current, dietPreferences: saved }))
  }
  function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!data.customerCart.length) return
    const address = deliveryAddress.trim() || profile.address.trim() || 'North Campus Hall'
    if (!['demo_card', 'cash_on_delivery'].includes(payment)) { onNotice('Choose a payment method before placing the order.'); return }
    const items = data.customerCart.map((item) => ({ kind: item.kind, item_id: item.id.slice(item.kind.length + 1), quantity: item.quantity, customization: item.customization ?? {} }))
    void apiRequest<{ id: string }>('/marketplace/orders', { method: 'POST', body: JSON.stringify({ payment_method: payment, address, promo_code: promoApplied ? promo : null, items }) }).then(async ({ id }) => {
      const orders = await apiRequest<typeof data.customerOrders>('/marketplace/orders')
      setData((current) => ({ ...current, customerOrders: orders, customerCart: [] }))
      setActiveOrderId(id); setStatusIndex(0); setSubpage('tracking'); onNotice('Your demo order was placed. No real payment was processed.')
    }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not place your order.'))
  }
  function requestCustomMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const dish = String(form.get('dish') ?? '').trim()
    if (!dish) return
    const request = { id: `CR-${Date.now().toString().slice(-4)}`, title: dish, customer: profile.name, date: `${String(form.get('date'))} · Serves ${String(form.get('servings'))}`, status: 'Pending' as const, note: `Preferred: ${String(form.get('preferred') || 'not specified')} · Avoid: ${String(form.get('avoid') || 'not specified')}` }
    setData((current) => ({ ...current, customRequests: [request, ...current.customRequests] }))
    setSubpage('none'); onNotice('Your custom meal request was sent to the chef for review.')
  }

  if (subpage === 'nutrition-details' && selectedMeal) return <><PortalHeader title="Estimated nutrition" description={`${selectedMeal.title} · ${selectedMeal.chef} · Per serving · illustrative estimate`} action={<PortalAction onClick={() => setSubpage('meal-details')}>← Back to Food Details</PortalAction>} /><PortalPanel title="Nutrition facts"><p>Values saved by the chef for this recipe. Missing nutrient values remain unavailable.</p><div className="portal-nutrient-list"><div><span>Calories</span><strong>{selectedMeal.calories} kcal</strong></div><div><span>Protein</span><strong>{selectedMeal.protein} g</strong></div><div><span>Carbohydrates</span><strong>Unavailable</strong></div><div><span>Total fat</span><strong>Unavailable</strong></div><div><span>Fiber</span><strong>Unavailable</strong></div></div><p className="portal-help">Actual nutrition varies with ingredient brands, preparation, cooking methods, and serving size. This is not medical advice.</p><h3>Ingredients</h3><ul>{selectedMeal.ingredients.map((ingredient) => <li key={ingredient.name}>{ingredient.name} — {ingredient.quantity} {ingredient.unit}</li>)}</ul><strong>Declared by the chef</strong><p>{selectedMeal.allergens}</p></PortalPanel></>

  if (subpage === 'meal-details' && selectedMeal) return <><PortalHeader title={selectedMeal.title} description={`Made by ${selectedMeal.chef} · Available today`} action={<PortalAction onClick={() => setSubpage('none')}>← Back to explore</PortalAction>} /><div className="portal-detail-layout portal-meal-detail-layout"><PortalPanel><div className="customer-meal-art"><img src={selectedMeal.image} alt={selectedMeal.title} /></div><div className="portal-row-between"><StatusPill value={selectedMeal.availability} /><strong>★ {selectedMeal.rating.toFixed(1)}</strong></div><p>{selectedMeal.description}</p><div className="portal-detail-grid"><div><small>Per serving</small><strong>{currency(selectedMeal.price)}</strong></div><div><small>Preparation</small><strong>35–45 min</strong></div></div></PortalPanel><div><PortalPanel title="Ingredients shared by the chef"><p>{selectedMeal.ingredients.map((item) => item.name).join(', ') || 'Ingredient details have not been provided.'}</p><small>For transparency</small></PortalPanel><PortalPanel title="Declared allergens"><p>{selectedMeal.allergens}. Contact the chef if you need more information.</p></PortalPanel><PortalPanel title="Estimated nutrition"><p>{selectedMeal.calories} kcal · {selectedMeal.protein} g protein per serving</p><PortalAction onClick={() => setSubpage('nutrition-details')}>View Full Nutrition</PortalAction><p className="portal-help">Medical personalization is off. Review the complete listing yourself.</p><button className="portal-text-button" onClick={() => onNavigate('health')}>View or update Health & Dietary Profile →</button></PortalPanel><div className="portal-inline-actions"><PortalAction kind="primary" onClick={() => setSubpage('customize')}>Customize & add · {currency(selectedMeal.price)}</PortalAction><PortalAction onClick={() => setSubpage('custom-request')}>Request custom meal</PortalAction></div></div></div></>

  if (subpage === 'customize' && selectedMeal) return <><PortalHeader title="Make it yours" description={`Only options approved by ${selectedMeal.chef} are available.`} action={<PortalAction onClick={() => setSubpage('meal-details')}>← Back to meal</PortalAction>} /><div className="portal-customer-customize-layout"><div className="portal-customer-option-stack"><PortalPanel title="Spice level"><p>Choose the heat level you prefer.</p><fieldset className="portal-choice-group"><legend>Choose one</legend>{['Mild', 'Medium', 'Hot'].map((value) => <label className={spice === value ? 'selected' : ''} key={value}><input type="radio" name="spice" checked={spice === value} onChange={() => setSpice(value)} />{value}</label>)}</fieldset></PortalPanel><PortalPanel title="Oil preference"><p>Choose one preparation option.</p><fieldset className="portal-choice-group"><legend>Choose one</legend>{['Light', 'Regular'].map((value) => <label className={oil === value ? 'selected' : ''} key={value}><input type="radio" name="oil" checked={oil === value} onChange={() => setOil(value)} />{value}</label>)}</fieldset></PortalPanel><PortalPanel title="Approved substitution"><label className="portal-toggle"><input type="checkbox" checked={substitution} onChange={(event) => setSubstitution(event.target.checked)} /><span>Brown rice instead of basmati</span><strong>+৳1.50</strong></label></PortalPanel><PortalPanel title="Special instructions"><label className="portal-field">Preparation note<textarea maxLength={300} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Add a preparation note (optional)" /></label><p className="portal-help">Requests outside the approved options may require chef review.</p></PortalPanel></div><aside className="portal-customer-order-summary"><PortalPanel title="Your meal"><img src={selectedMeal.image} alt={selectedMeal.title} /><div className="portal-customer-summary-meal"><strong>{selectedMeal.title}</strong><span>by {selectedMeal.chef}</span><small>Base price · {currency(selectedMeal.price)}</small></div><div className="portal-summary-line"><span>Spice</span><strong>{spice}</strong></div><div className="portal-summary-line"><span>Oil</span><strong>{oil}</strong></div>{substitution && <div className="portal-summary-line"><span>Brown rice</span><strong>+৳1.50</strong></div>}<div className="portal-summary-total"><span>Total</span><strong>{currency(selectedMeal.price + (substitution ? 1.5 : 0))}</strong></div><PortalAction kind="primary" onClick={() => addMealToCart(selectedMeal)}>Add to cart</PortalAction><p className="portal-help">Your exact selections will be saved with this order.</p></PortalPanel></aside></div></>

  if (subpage === 'grocery-details' && selectedProduct) return <><PortalHeader title={selectedProduct.name} description={`${selectedProduct.category} · ${selectedProduct.supplier}`} action={<PortalAction onClick={() => { setSubpage('none'); setSelectedProduct(null) }}>← Back to groceries</PortalAction>} /><PortalPanel className="customer-product-detail"><img src={selectedProduct.image} alt={selectedProduct.name} /><StatusPill value={selectedProduct.stock} /><p>{selectedProduct.unit} · {selectedProduct.supplier}</p><div className="portal-detail-grid"><div><small>Unit price</small><strong>{currency(selectedProduct.price)}</strong></div><div><small>Nutrition</small><strong>{selectedProduct.nutritionNote}</strong></div></div><p>Review the package label for ingredient, allergen, and cross-contact details. Contact the supplier if you need more information.</p><PortalAction kind="primary" disabled={selectedProduct.stock === 'Unavailable'} onClick={() => addProductToCart(selectedProduct)}>{selectedProduct.stock === 'Unavailable' ? 'Currently unavailable' : 'Add to cart'}</PortalAction></PortalPanel></>

  if (subpage === 'custom-request' && selectedMeal) return <><PortalHeader title="Request a custom meal" description="Describe what you need. The chef reviews and accepts requests before they become orders." action={<PortalAction onClick={() => setSubpage('meal-details')}>← Back to meal</PortalAction>} /><PortalPanel><form className="portal-form-grid" onSubmit={requestCustomMeal}><label className="portal-field full">Requested dish or meal *<textarea name="dish" required defaultValue={`Mild ${selectedMeal.title.toLowerCase()} with extra vegetables`} /></label><label className="portal-field">Preferred ingredients<input name="preferred" placeholder="e.g. carrots, spinach" /></label><label className="portal-field">Ingredients to avoid<input name="avoid" placeholder="e.g. peanuts" /></label><label className="portal-field">Spice preference<select name="spice"><option>Mild</option><option>Medium</option><option>Hot</option></select></label><label className="portal-field">Oil preference<select name="oil"><option>Light</option><option>Regular</option></select></label><label className="portal-field">Serving quantity *<input name="servings" type="number" min="1" max="30" defaultValue="3" required /></label><label className="portal-field">Desired date *<input name="date" type="date" required /></label><label className="portal-field">Optional budget<input name="budget" type="number" min="0" step="0.01" placeholder="৳35" /></label><label className="portal-field full">Additional instructions<textarea name="instructions" rows={3} placeholder="Anything else the chef should review?" /></label><div className="portal-form-actions full"><PortalAction type="button" onClick={() => setSubpage('meal-details')}>Cancel</PortalAction><PortalAction kind="primary" type="submit">Submit for chef review</PortalAction></div></form></PortalPanel></>

  if ((page === 'cart' && !['checkout', 'tracking'].includes(subpage)) || subpage === 'cart') return <><PortalHeader title="Your cart" description="Review quantities and saved customizations before checkout." action={<PortalAction onClick={() => { setSubpage('none'); onNavigate('explore') }}>Continue shopping</PortalAction>} />
    <div className="portal-detail-layout portal-cart-layout"><PortalPanel>{data.customerCart.length ? data.customerCart.map((item) => { const image = item.kind === 'meal' ? meals.find((meal) => item.id === `meal:${meal.id}`)?.image : products.find((product) => item.id === `grocery:${product.id}`)?.image; return <div className="portal-cart-row" key={item.id}><img className="portal-cart-item-image" src={image ?? meals[0]?.image} alt="" /><div className="portal-cart-item-info"><strong>{item.name}</strong><small>{item.chef ?? item.unit} · {item.customization?.spice ? `${item.customization.spice} spice · ${item.customization.oil} oil` : ''}{item.customization?.substitution ? ' · Brown rice' : ''}</small></div><div className="portal-quantity-control"><button aria-label={`Decrease ${item.name}`} onClick={() => changeCartQuantity(item.id, -1)}>−</button><strong>{item.quantity}</strong><button aria-label={`Increase ${item.name}`} onClick={() => changeCartQuantity(item.id, 1)}>+</button></div><strong>{currency(item.price * item.quantity)}</strong><button className="portal-remove-row" aria-label={`Remove ${item.name}`} onClick={() => changeCartQuantity(item.id, -item.quantity)}>Remove item</button></div>}) : <PortalEmpty title="Your cart is empty" text="Explore meals and groceries to start an order." action={<PortalAction kind="primary" onClick={() => setSubpage('none')}>Continue shopping</PortalAction>} />}</PortalPanel><PortalPanel title="Order summary"><div className="portal-summary-line"><span>Subtotal</span><strong>{currency(subtotal)}</strong></div><div className="portal-summary-line"><span>Delivery</span><strong>{currency(deliveryFee)}</strong></div><div className="portal-summary-line"><span>Service fee</span><strong>{currency(serviceFee)}</strong></div><form className="portal-promo-form" onSubmit={(event) => { event.preventDefault(); applyPromo() }}><input aria-label="Promo code" placeholder="Promo code" value={promo} onChange={(event) => setPromo(event.target.value)} /><button type="submit">Apply</button></form>{discount > 0 && <div className="portal-summary-line"><span>Discount</span><strong>−{currency(discount)}</strong></div>}<div className="portal-summary-total"><span>Total</span><strong>{currency(orderTotal)}</strong></div><PortalAction kind="primary" disabled={!data.customerCart.length} onClick={() => setSubpage('checkout')}>Proceed to checkout</PortalAction><p className="portal-help">Your customization choices stay with the cart item.</p></PortalPanel></div>
  </>

  if (subpage === 'checkout') return <><PortalHeader title="Checkout" description="Choose delivery and payment details before placing your simulated order." /><form className="portal-detail-layout portal-checkout-layout" onSubmit={placeOrder}><div><PortalPanel title="Delivery address"><label className="portal-choice"><input type="radio" checked={deliveryAddress === data.customerProfile.address} onChange={() => setDeliveryAddress(data.customerProfile.address)} />Home · {data.customerProfile.address} · {data.customerProfile.phone}</label><label className="portal-choice"><input type="radio" checked={deliveryAddress === 'Campus Hall'} onChange={() => setDeliveryAddress('Campus Hall')} />Use Campus · North Campus Hall</label></PortalPanel><PortalPanel title="Delivery time"><label className="portal-choice"><input type="radio" name="delivery" checked={deliveryTime === 'soon'} onChange={() => setDeliveryTime('soon')} />As soon as possible · Estimated 12:40–1:00 PM</label><label className="portal-choice"><input type="radio" name="delivery" checked={deliveryTime === 'scheduled'} onChange={() => setDeliveryTime('scheduled')} />Schedule delivery · 1:30–2:00 PM</label></PortalPanel><PortalPanel title="Payment method"><label className="portal-choice"><input type="radio" name="payment" checked={payment === 'demo_card'} onChange={() => setPayment('demo_card')} />Demo card · Ending 4242 · simulated payment</label><label className="portal-choice"><input type="radio" name="payment" checked={payment === 'cash_on_delivery'} onChange={() => setPayment('cash_on_delivery')} />Cash on delivery · Pay the delivery partner</label><p className="portal-help">No real payment will be processed. Checkout is a demonstration flow.</p></PortalPanel></div><PortalPanel title="Order summary">{data.customerCart.map((item) => <div className="portal-summary-line" key={item.id}><span>{item.name} × {item.quantity}</span><strong>{currency(item.price * item.quantity)}</strong></div>)}<div className="portal-summary-total"><span>Total</span><strong>{currency(orderTotal)}</strong></div><button className="button primary" type="submit" disabled={!data.customerCart.length}>Place demo order</button></PortalPanel></form></>

  if (subpage === 'tracking' && activeOrder) return <><PortalHeader title={`Order ${activeOrder.id}`} description={`Estimated delivery · ${activeOrder.date}`} action={<PortalAction onClick={() => { setSubpage('none'); onNavigate('orders') }}>← All orders</PortalAction>} /><PortalPanel title="Interactive delivery demo"><p>Advance through each order handoff. The simulated status is saved with your order.</p><div className="portal-inline-actions"><PortalAction onClick={() => setStatusIndex((value) => Math.max(0, value - 1))}>← Previous</PortalAction><PortalAction onClick={() => setStatusIndex(0)}>Restart</PortalAction><PortalAction kind="primary" onClick={() => setStatusIndex((value) => Math.min(mealSteps.length - 1, value + 1))}>Advance status</PortalAction></div><div className="portal-tracking-list">{mealSteps.map((step, index) => <div className={index <= statusIndex ? 'current' : ''} key={step}><span>{index + 1}</span><strong>{step}</strong>{index === statusIndex && <small>{step === 'Order placed' ? 'We sent your order to the chef for confirmation.' : `Your order is now ${step.toLowerCase()}.`}</small>}</div>)}</div><div className="portal-inline-actions"><PortalAction onClick={() => { setData((current) => ({ ...current, customerOrders: current.customerOrders.map((order) => order.id === activeOrder.id ? { ...order, status: 'Cancellation requested' } : order) })); onNotice('Cancellation request sent for review.') }}>Request cancellation</PortalAction><PortalAction onClick={() => onNotice('Items from this order were added to your cart.')}>Reorder items</PortalAction></div></PortalPanel></>

  if (subpage === 'diet-setup') return <><PortalHeader title="Dietary preferences" description="Choose preferences for deterministic, illustrative meal-plan suggestions." action={<PortalAction onClick={() => setSubpage('none')}>Cancel</PortalAction>} /><PortalPanel><form className="portal-form-grid" onSubmit={(event) => { event.preventDefault(); void saveDietPreferences().then(() => { onNavigate('diet-plan'); onNotice('Preferences saved. Your sample plan uses catalog information only.') }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not save preferences.')) }}><label className="portal-field">Diet preference<select value={dietPrefs.preference} onChange={(event) => setDietPrefs((current) => ({ ...current, preference: event.target.value }))}><option>Balanced</option><option>Vegetarian</option><option>High protein</option><option>Plant-based</option></select></label><label className="portal-field">Daily budget<input type="number" min="0" step="1" value={dietPrefs.budget} onChange={(event) => setDietPrefs((current) => ({ ...current, budget: Number(event.target.value) }))} /></label><label className="portal-field">Allergies<input value={dietPrefs.allergies} onChange={(event) => setDietPrefs((current) => ({ ...current, allergies: event.target.value }))} placeholder="List known allergies" /></label><label className="portal-field">Ingredients to avoid<input value={dietPrefs.excluded} onChange={(event) => setDietPrefs((current) => ({ ...current, excluded: event.target.value }))} /></label><label className="portal-field">Servings<input type="number" min="1" max="20" value={dietPrefs.servings} onChange={(event) => setDietPrefs((current) => ({ ...current, servings: Number(event.target.value) }))} /></label><p className="portal-help full">Preferences are not a medical assessment. Check recipe ingredients and allergen information with the chef before ordering.</p><div className="portal-form-actions full"><PortalAction kind="primary" type="submit">Save preferences</PortalAction></div></form></PortalPanel></>

  if (page === 'diet-plan') return <><PortalHeader eyebrow="Illustrative draft" title="Balanced weekly diet plan" description="Preference-aware educational suggestions from available meal records. This plan is not medical advice." action={<><PortalAction onClick={() => setSubpage('diet-setup')}>Edit preferences</PortalAction><PortalAction kind="primary" onClick={() => { setData((current) => ({ ...current, dietPlanSaved: true })); onNotice('Diet plan saved to this browser.') }}>Save diet plan</PortalAction></>} />
    <PortalPanel><div className="portal-week-tabs">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <button key={day}>{day}</button>)}</div><h2>Monday</h2><p>3 meals · 1 optional snack · {dietPrefs.preference} preferences</p><PortalStats items={[{ label: 'Calories', value: '1,920 kcal', detail: 'Illustrative' }, { label: 'Protein', value: '94 g', detail: 'Estimated' }, { label: 'Carbs', value: '244 g', detail: 'Estimated' }, { label: 'Fat', value: '61 g', detail: 'Estimated' }]} />
      {['BREAKFAST|Oats with berries & seeds|420 kcal|Rolled oats, banana, berries, chia seeds', 'LUNCH|Chicken, brown rice & greens|610 kcal|Chicken breast, brown rice, seasonal greens', 'DINNER|Garden vegetable thali|670 kcal|Vegetables, dhal, rice, yogurt served separately', 'OPTIONAL SNACK|Apple with seed butter|220 kcal|Apple, sunflower seed butter'].map((entry) => { const [kind, name, kcal, ingredients] = entry.split('|'); return <article className="portal-plan-meal" key={kind}><span className="eyebrow">{kind}</span><div className="portal-row-between"><div><h3>{name}</h3><p>{kcal} · {ingredients}</p><small>Preference-based sample. Review ingredient and allergen details before ordering.</small></div><div className="portal-inline-actions"><PortalAction onClick={() => onNotice(`${name} details are available from Explore food.`)}>View meal details</PortalAction><PortalAction onClick={() => onNotice('Serving size changed for this sample plan.')}>Change serving size</PortalAction>{kind === 'LUNCH' && <PortalAction onClick={() => onNotice('Choose a replacement from Explore food.')}>Replace meal</PortalAction>}</div></div></article> })}
      <div className="portal-inline-actions"><PortalAction kind="primary" onClick={() => { const planIngredients = meals[0]?.ingredients ?? []; if (meals[0]) addIngredients(planIngredients, meals[0].title); onNavigate('groceries') }}>Generate Grocery List</PortalAction><PortalAction onClick={() => onNotice('A new rules-based sample draft is ready.')}>Regenerate draft</PortalAction></div>
    </PortalPanel><p className="portal-help">Sample data only. No outcome, medical suitability, weight change, or fitness result is guaranteed.</p>
  </>

  if (page === 'health') return <><PortalHeader eyebrow="Private profile" title="Health & dietary profile" description="Manage the food preferences and allergy notes you choose to share with yourself." /><PortalPanel title="Dietary preferences"><form className="portal-form-grid" onSubmit={(event) => { event.preventDefault(); void saveDietPreferences().then(() => onNotice('Your dietary profile was saved to your account.')).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not save dietary profile.')) }}><label className="portal-field">Diet preference<select value={dietPrefs.preference} onChange={(event) => setDietPrefs((current) => ({ ...current, preference: event.target.value }))}><option>Balanced</option><option>Vegetarian</option><option>High protein</option><option>Plant-based</option></select></label><label className="portal-field">Allergies<input value={dietPrefs.allergies} onChange={(event) => setDietPrefs((current) => ({ ...current, allergies: event.target.value }))} /></label><label className="portal-field full">Ingredients to avoid<input value={dietPrefs.excluded} onChange={(event) => setDietPrefs((current) => ({ ...current, excluded: event.target.value }))} /></label><p className="portal-help full">Private by default. These preferences are not shared with chefs, suppliers, or delivery partners. Food tags are not a medical suitability guarantee.</p><div className="portal-form-actions full"><PortalAction kind="primary" type="submit">Save preferences</PortalAction><PortalAction onClick={() => onNavigate('diet-plan')}>Open diet plan</PortalAction></div></form></PortalPanel><PortalPanel title="Privacy & data settings"><p>AI dietary insights and medical-report analysis are not available in this version.</p><button className="portal-text-button" onClick={() => onNotice('Your dietary preferences are stored in your signed-in workspace.')}>Learn about privacy</button></PortalPanel></>

  if (page === 'orders') {
    const orders = data.customerOrders.filter((order) => `${order.id} ${order.item} ${order.status}`.toLowerCase().includes(normalizedQuery) && (ordersTab === 'Active' ? !['Delivered', 'Cancelled'].includes(order.status) : ['Delivered', 'Cancelled'].includes(order.status)))
    return <><PortalHeader title="My orders" description="Track active meals, review past orders, or reorder." action={<PortalAction kind="primary" onClick={() => onNavigate('explore')}>Order food</PortalAction>} /><PortalPanel className="portal-customer-orders-panel"><div className="portal-filter-row"><button className={ordersTab === 'Active' ? 'active' : ''} onClick={() => setOrdersTab('Active')}>Active</button><button className={ordersTab === 'Order history' ? 'active' : ''} onClick={() => setOrdersTab('Order history')}>Order history</button></div>{orders.length ? <div className="portal-customer-orders-list">{orders.map((order) => { const orderImage = meals.find((meal) => order.item.toLowerCase().includes(meal.title.toLowerCase()))?.image ?? products.find((product) => order.item.toLowerCase().includes(product.name.toLowerCase()))?.image ?? meals[0]?.image; return <article className="portal-order-card portal-customer-order-card" key={order.id}><img src={orderImage} alt="" /><div className="portal-customer-order-info"><span>{order.id} · {order.date}</span><h3>{order.item}</h3><p>{order.details}</p></div><div className="portal-customer-order-status"><StatusPill value={order.status} /><strong>{currency(order.total)}</strong><div className="portal-inline-actions">{!['Delivered', 'Cancelled'].includes(order.status) && <PortalAction kind="primary" onClick={() => { setActiveOrderId(order.id); setStatusIndex(Math.max(0, mealSteps.indexOf(order.status))); setSubpage('tracking') }}>Track order</PortalAction>}<PortalAction onClick={() => onNotice(`${order.item} added to your cart for reorder.`)}>Reorder</PortalAction></div></div></article>})}</div> : <PortalEmpty title={`No ${ordersTab.toLowerCase()} yet`} text="Your orders will appear here after checkout." />}</PortalPanel></>
  }

  if (page === 'subscriptions') return <><PortalHeader title="Meal subscriptions" description="Choose flexible home-cooked lunches and dinners from chefs you trust." action={<PortalAction kind="primary" onClick={() => onNotice('Browse available meal plans below.')}>Browse subscriptions</PortalAction>} /><PortalPanel title="Your plans">{data.subscriptions.map((subscription) => <article className="portal-order-card" key={subscription.id}><div className="portal-row-between"><div><strong>{subscription.title}</strong><p>{subscription.days}</p></div><StatusPill value={subscription.status} /></div><div className="portal-row-between"><strong>{currency(subscription.price)} / week</strong><div className="portal-inline-actions"><PortalAction onClick={() => { const status = subscription.status === 'Active' ? 'paused' : 'active'; void apiRequest<typeof subscription>(`/marketplace/subscriptions/${encodeURIComponent(subscription.id)}`, { method: 'PATCH', body: JSON.stringify({ ...subscription, status }) }).then((saved) => setData((current) => ({ ...current, subscriptions: current.subscriptions.map((item) => item.id === subscription.id ? saved : item) }))).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update plan.')) }}>{subscription.status === 'Active' ? 'Pause' : 'Resume'}</PortalAction><PortalAction onClick={() => onNotice('Subscription schedule opened.')}>Manage</PortalAction></div></div></article>)}</PortalPanel><PortalPanel title="Weekly lunch plan"><p>Five home-cooked lunches, delivered on your schedule. Pause or resume anytime.</p><strong>From ৳54 / week</strong><PortalAction kind="primary" onClick={() => { void apiRequest<typeof data.subscriptions[number]>('/marketplace/subscriptions', { method: 'POST', body: JSON.stringify({ title: 'Weekly lunch plan', days: 'Mon-Fri Lunch', price: 54 }) }).then((saved) => { setData((current) => ({ ...current, subscriptions: [saved, ...current.subscriptions] })); onNotice('Weekly lunch plan started.') }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not start plan.')) }}>Start weekly plan</PortalAction></PortalPanel></>

  if (page === 'favorites') return <><PortalHeader title="Favorites" description="Keep meals you want to find again close at hand." /><div className="portal-customer-meal-grid">{meals.filter((meal) => favorites.includes(meal.id)).map((meal) => <MealCard key={meal.id} meal={meal} onOpen={openMeal} onQuickAdd={quickAddMeal} onFavorite={toggleFavorite} saved />)}</div>{favorites.length === 0 && <PortalEmpty title="No saved meals yet" text="Save a meal from Explore food to add it to your favorites." action={<PortalAction kind="primary" onClick={() => onNavigate('explore')}>Explore meals</PortalAction>} />}</>

  if (page === 'profile') return <><PortalHeader title="Your profile" description="Manage the contact details used for your orders." /><PortalPanel title="Personal information"><form className="portal-form-grid" onSubmit={(event) => { event.preventDefault(); void saveCustomerProfile().then(() => onNotice('Your profile was saved.')).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not save profile.')) }}><label className="portal-field">Full name<input required value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></label><label className="portal-field">Email address<input type="email" required value={profile.email} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} /></label><label className="portal-field">Phone number<input required value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label><label className="portal-field full">Delivery address<input required value={profile.address} onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))} /></label><div className="portal-form-actions full"><PortalAction kind="primary" type="submit">Save profile</PortalAction><PortalAction onClick={() => onNavigate('health')}>Health & dietary profile</PortalAction></div></form></PortalPanel></>

  if (page === 'groceries') return <><PortalHeader eyebrow="Fresh pantry" title="Grocery marketplace" description="Shop products from local suppliers and platform-curated essentials." action={<PortalAction onClick={() => setSubpage('cart')}>Grocery cart ({data.customerCart.reduce((sum, item) => sum + item.quantity, 0)})</PortalAction>} /><div className="portal-filter-row">{['All', ...new Set(products.map((product) => product.category))].map((category) => <button className={mealCategory === category ? 'active' : ''} key={category} onClick={() => setMealCategory(category)}>{category}</button>)}</div><div className="portal-customer-meal-grid">{filteredProducts.filter((product) => mealCategory === 'All' || product.category === mealCategory).map((product) => <article className="portal-product-card" key={product.id}><div className="portal-product-icon"><img src={product.image} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} /></div><StatusPill value={product.stock} /><span className="eyebrow">{product.category}</span><h2>{product.name}</h2><p>{product.unit} · {product.supplier}</p><small>{product.nutritionNote}</small><div className="portal-row-between"><strong>{currency(product.price)}</strong><PortalAction onClick={() => { setSelectedProduct(product); setSubpage('grocery-details') }}>View details</PortalAction></div><PortalAction kind="primary" disabled={product.stock === 'Unavailable'} onClick={() => addProductToCart(product)}>{product.stock === 'Unavailable' ? 'Unavailable' : 'Add to cart'}</PortalAction></article>)}</div></>

  if (page === 'grocery-list') return <GroceryListPage items={listItems} setItems={setListItems} onAddItem={addManualItem} onExplore={() => onNavigate('explore')} />

  if (page === 'explore') return <><PortalHeader eyebrow="Explore" title="Food that feels like home" description="Browse meals prepared by local home chefs. Dietary tags reflect preferences, not medical suitability." /><div className="portal-catalog-controls"><input value={mealSearch} onChange={(event) => setMealSearch(event.target.value)} aria-label="Search food by meal or chef" placeholder="Search by food or chef" /><select value={mealCategory} onChange={(event) => setMealCategory(event.target.value)} aria-label="Meal category">{categories.map((category) => <option key={category}>{category}</option>)}</select><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort meals"><option>Recommended</option><option>Price: Low to high</option><option>Top rated</option></select></div><div className="portal-filter-row">{['All', 'Vegetarian', 'Comfort food', 'High protein', 'Under ৳10', 'Delivers nearby'].map((name) => <button key={name} onClick={() => { if (name === 'Vegetarian') setMealCategory('Vegetarian'); else if (name === 'Comfort food') setMealCategory('Comfort food'); else if (name === 'All') setMealCategory('All'); else onNotice(`${name} meals selected.`) }}>{name}</button>)}</div>{catalogLoading ? <PortalPanel><div role="status">Loading meals…</div></PortalPanel> : catalogError ? <PortalEmpty title="We couldn't load meals" text="Check the Supabase catalog connection and retry." action={<PortalAction onClick={() => { setCatalogLoading(true); setCatalogError(false); setRetry((value) => value + 1) }}>Retry</PortalAction>} /> : visibleMeals.length ? <div className="portal-customer-meal-grid">{visibleMeals.map((meal) => <MealCard key={meal.id} meal={meal} onOpen={openMeal} onQuickAdd={quickAddMeal} onFavorite={toggleFavorite} saved={favorites.includes(meal.id)} />)}</div> : <PortalEmpty title="No meals match your search" text="Change your search or filters to see more meals." action={<PortalAction onClick={() => { setMealSearch(''); setMealCategory('All') }}>Clear filters</PortalAction>} />}</>

  return <>
    <section className="market-home-hero">
      <div className="market-home-copy">
        <span className="market-eyebrow"><i /> Made by cooks in your community</span>
        <h1>Fresh homemade meals,<br /><em>made your way.</em></h1>
        <p>Discover honest ingredients, chef-approved customizations, and comforting food prepared close to home.</p>
        <form className="market-home-search" onSubmit={(event) => { event.preventDefault(); onNavigate('explore') }}>
          <span aria-hidden="true">⌕</span><input value={query} onChange={(event) => onSearch(event.target.value)} placeholder="What would you like to eat?" aria-label="Search meals" />
          <button type="submit">Explore food <span aria-hidden="true">→</span></button>
        </form>
        <div className="market-home-promises"><span>✓ &nbsp;Verified home chefs</span><span>✓ &nbsp;Clear ingredients</span><span>✓ &nbsp;Flexible meals</span></div>
      </div>
      <div className="market-home-photo" role="img" aria-label="A home cook preparing a homemade meal"><div><span className="market-photo-heart">♡</span><span><b>Cooked with care</b><small>Real kitchens, familiar flavors</small></span></div></div>
    </section>
    <section className="market-diet-banner">
      <div className="market-diet-icon" aria-hidden="true">♧</div>
      <div className="market-diet-copy"><span>Personalized planning · illustrative</span><h2>Create Your Personal Diet Plan</h2><p>Build a meal plan around your dietary needs, food preferences, and fitness goals.</p></div>
      <div className="market-diet-actions"><PortalAction kind="primary" onClick={() => onNavigate('diet-plan')}>Create Diet Plan</PortalAction><PortalAction onClick={() => onNavigate('diet-plan')}>View My Diet Plans</PortalAction><PortalAction onClick={() => onNavigate('grocery-list')}>Generate Grocery List</PortalAction></div>
    </section>
    <div className="market-section-heading"><div><span>Made nearby</span><h2>Popular this week</h2></div><button onClick={() => onNavigate('explore')}>Explore all food →</button></div>
    {catalogLoading ? <div className="catalog-state" role="status">Loading meals…</div> : catalogError ? <PortalEmpty title="We couldn’t load meals" text="The food catalog is unavailable right now. Try again shortly." action={<PortalAction onClick={() => { setCatalogLoading(true); setCatalogError(false); setRetry((value) => value + 1) }}>Retry</PortalAction>} /> : <div className="portal-customer-meal-grid">{meals.slice(0, 3).map((meal) => <MealCard key={meal.id} meal={meal} onOpen={openMeal} onQuickAdd={quickAddMeal} onFavorite={toggleFavorite} saved={favorites.includes(meal.id)} />)}</div>}
    <section className="feature-band market-feature-band"><div><span className="feature-number">01</span><b>Know what’s inside</b><p>Chef-entered ingredients and declared allergen information, before you order.</p></div><div><span className="feature-number">02</span><b>Make it yours</b><p>Adjust only the spice, oil, and ingredients your chef has made customizable.</p></div><div><span className="feature-number">03</span><b>Plan your week</b><p>Subscribe to flexible lunch and dinner plans from cooks you trust.</p></div></section>
    <section className="split-promo market-split-promo"><div className="subscription-card"><span className="market-eyebrow">Meal plans</span><h2>Home-cooked, on your schedule</h2><p>Weekly lunches from ৳54. Pause or resume anytime.</p><PortalAction kind="secondary" onClick={() => onNavigate('subscriptions')}>Browse subscriptions</PortalAction></div><div className="grocery-card"><span className="market-eyebrow">Fresh pantry</span><h2>Ingredients for your own kitchen</h2><p>Groceries from trusted local suppliers and platform-curated essentials.</p><PortalAction kind="secondary" onClick={() => onNavigate('groceries')}>Shop groceries</PortalAction></div></section>
  </>

  function toggleFavorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id]
    setFavorites(next); setData((current) => ({ ...current, customerFavorites: next }))
    void apiRequest(`/marketplace/favorites/${encodeURIComponent(id)}`, { method: 'PUT' }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update favorite.'))
  }
}

function MealCard({ meal, onOpen, onQuickAdd, onFavorite, saved }: { meal: Meal; onOpen: (meal: Meal) => void; onQuickAdd?: (meal: Meal) => void; onFavorite: (id: string) => void; saved: boolean }) {
  return <article className="portal-meal-card"><div className="portal-meal-art"><img src={meal.image} alt={meal.title} loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} /><StatusPill value={meal.tag} /><button className={`portal-favorite ${saved ? 'saved' : ''}`} aria-label={`${saved ? 'Remove' : 'Save'} ${meal.title} ${saved ? 'from' : 'to'} favorites`} aria-pressed={saved} onClick={() => onFavorite(meal.id)}>{saved ? '♥' : '♡'}</button></div><div className="portal-meal-rating">★ {meal.rating.toFixed(1)}</div><h2>{meal.title}</h2><p>by {meal.chef} · Serves 1</p><small>{meal.calories} kcal · {meal.protein} g protein · Allergens: {meal.allergens}</small><div className="portal-row-between"><strong>{currency(meal.price)}</strong><PortalAction onClick={() => onOpen(meal)}>Details</PortalAction></div>{onQuickAdd && <PortalAction kind="primary" onClick={() => onQuickAdd(meal)}>Quick add</PortalAction>}</article>
}



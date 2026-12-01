import { useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from '../../../lib/api'
import type { WorkspaceMeal, WorkspaceOrder, WorkspaceRequest } from '../workspaceData'
import { useWorkspace } from '../WorkspaceContext'
import { PortalAction, PortalEmpty, PortalHeader, PortalPanel, PortalStats, StatusPill } from '../PortalElements'

type ChefPortalProps = {
  page: string
  query: string
  onNavigate: (page: string) => void
  onNotice: (message: string) => void
}

const nextOrderStatus: Partial<Record<WorkspaceOrder['status'], WorkspaceOrder['status']>> = {
  New: 'Accepted', Accepted: 'Preparing', Preparing: 'Ready for pickup',
}

function ChefMealEditor({ meal, onSave, onCancel }: { meal?: WorkspaceMeal; onSave: (meal: WorkspaceMeal) => void; onCancel: () => void }) {
  const [name, setName] = useState(meal?.name ?? '')
  const [category, setCategory] = useState(meal?.category ?? 'Comfort food')
  const [price, setPrice] = useState(String(meal?.price ?? ''))
  const [servings, setServings] = useState('4')
  const [ingredients, setIngredients] = useState(meal?.ingredients ?? ['Chicken breast', 'Basmati rice', 'Coconut milk'])
  const [description, setDescription] = useState(meal?.description ?? '')
  const [allergens, setAllergens] = useState(meal?.allergens ?? '')
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = Number(price)
    if (!name.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Enter a dish name and a price greater than zero.')
      return
    }
    if (!ingredients.some((ingredient) => ingredient.trim())) {
      setError('Add at least one ingredient before saving.')
      return
    }
    onSave({ id: meal?.id ?? crypto.randomUUID(), name: name.trim(), category, price: amount, status: meal?.status ?? 'Draft', description, allergens, ingredients: ingredients.filter((item) => item.trim()) })
  }

  return <>
    <PortalHeader eyebrow="Chef / Food & menus" title={meal ? 'Edit food' : 'Add food'} description="Describe your dish and the ingredients customers will see before ordering." />
    <form className="portal-editor-grid" onSubmit={submit}>
      <div className="portal-editor-main">
        <PortalPanel title="Food details"><div className="portal-form-grid">
          <label className="portal-field full">Food name *<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Slow-cooked chicken curry" /></label>
          <label className="portal-field">Approved category *<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Comfort food</option><option>Vegetarian</option><option>Rice dishes</option><option>Curries</option></select></label>
          <label className="portal-field">Price per serving *<input required type="number" min="0.01" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></label>
          <label className="portal-field">Recipe servings<input type="number" min="1" max="100" value={servings} onChange={(event) => setServings(event.target.value)} /></label>
          <label className="portal-field">Preparation time<input type="number" min="5" max="600" defaultValue="35" /> <small>minutes</small></label>
          <label className="portal-field full">Description<textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Tell customers what makes this dish special." /></label>
          <label className="portal-field full">Declared allergens<input value={allergens} onChange={(event) => setAllergens(event.target.value)} placeholder="e.g. Coconut; possible dairy cross-contact" /></label>
        </div></PortalPanel>
        <PortalPanel title="Ingredients & nutrition" action={<span className="portal-muted">Estimated from ingredient records</span>}>
          <p className="portal-help">Nutrition estimates are deterministic, educational values from saved ingredient data. Missing values stay unavailable; they are never treated as zero.</p>
          <div className="portal-ingredient-list">{ingredients.map((ingredient, index) => <div className="portal-ingredient-row" key={`${index}-${ingredient}`}>
            <label className="portal-field">Ingredient<input value={ingredient} onChange={(event) => setIngredients((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="Search ingredient" /></label>
            <label className="portal-field">Quantity<input type="number" min="0.01" step="0.01" defaultValue={index === 0 ? '600' : index === 1 ? '300' : '200'} /></label>
            <label className="portal-field">Unit<select defaultValue={index === 2 ? 'ml' : 'g'}><option>g</option><option>ml</option><option>piece</option><option>teaspoon</option></select></label>
            <button type="button" className="portal-remove-row" aria-label={`Remove ${ingredient || 'ingredient'}`} onClick={() => setIngredients((items) => items.filter((_, itemIndex) => itemIndex !== index))}>×</button>
          </div>)}</div>
          <div className="portal-inline-actions"><PortalAction type="button" onClick={() => setIngredients((items) => [...items, ''])}>+ Add ingredient</PortalAction><PortalAction type="button" onClick={() => setPreview(true)}>Calculate nutrition</PortalAction></div>
          {preview && <div className="portal-nutrition-preview"><strong>Nutrition preview · per serving</strong><span>Estimated from {ingredients.filter((item) => item.trim()).length} matched ingredient records, divided by {Math.max(1, Number(servings) || 1)} servings.</span><small>Some nutrients may be unavailable when ingredient records are incomplete.</small></div>}
        </PortalPanel>
        {error && <p className="portal-error" role="alert">{error}</p>}
        <div className="portal-form-actions"><PortalAction type="button" onClick={onCancel}>Cancel</PortalAction><PortalAction type="submit" kind="primary">Save food</PortalAction></div>
      </div>
      <aside className="portal-editor-aside"><PortalPanel title="Customer preview"><span className="portal-muted">{category}</span><h2>{name || 'Your dish name'}</h2><p>{ingredients.filter(Boolean).join(', ') || 'Your ingredient list will appear here.'}</p><strong>৳{Number(price || 0).toFixed(2)}</strong><p className="portal-help">Recipe saved as a draft. Publish it from Food & menus when it is ready for customers.</p></PortalPanel></aside>
    </form>
  </>
}

export function ChefPortal({ page, query, onNavigate, onNotice }: ChefPortalProps) {
  const { data, setData } = useWorkspace()
  const [editingMeal, setEditingMeal] = useState<WorkspaceMeal | undefined>()
  const [showMealEditor, setShowMealEditor] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [categoryReason, setCategoryReason] = useState('')
  const [responseId, setResponseId] = useState<string | null>(null)
  const [responseText, setResponseText] = useState('')
  const [orderFilter, setOrderFilter] = useState('All')
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [updatingOrder, setUpdatingOrder] = useState<string | null>(null)
  const [ordersLoading, setOrdersLoading] = useState(true)
  const normalizedQuery = query.trim().toLowerCase()

  useEffect(() => {
    let active = true
    setData((current) => ({ ...current, chefMeals: [], chefOrders: [] }))
    void Promise.all([apiRequest<WorkspaceMeal[]>('/chef/meals'), apiRequest<WorkspaceOrder[]>('/partner/orders')]).then(([meals, orders]) => { if (active) setData((current) => ({ ...current, chefMeals: meals, chefOrders: orders })) }).catch((error) => { if (active) onNotice(error instanceof Error ? error.message : 'Could not load chef workspace data.') }).finally(() => { if (active) setOrdersLoading(false) })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateOrder(orderId: string, status: WorkspaceOrder['status']) {
    setUpdatingOrder(orderId)
    void apiRequest(`/partner/orders/${encodeURIComponent(orderId)}`, { method: 'PATCH', body: JSON.stringify({ status }) }).then(() => {
      setData((current) => ({ ...current, chefOrders: current.chefOrders.map((order) => order.id === orderId ? { ...order, status } : order) }))
      onNotice(`${orderId} updated: ${status}.`)
    }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update order.')).finally(() => setUpdatingOrder(null))
  }

  async function saveMeal(meal: WorkspaceMeal) {
    try {
      const exists = data.chefMeals.some((item) => item.id === meal.id)
      let saved: WorkspaceMeal
      if (exists) {
        try { saved = await apiRequest<WorkspaceMeal>(`/chef/meals/${encodeURIComponent(meal.id)}`, { method: 'PATCH', body: JSON.stringify({ title: meal.name, category: meal.category, price: meal.price, visibility: meal.status.toLowerCase(), description: meal.description, allergens: meal.allergens, ingredients: meal.ingredients ?? [] }) }) }
        catch { saved = await apiRequest<WorkspaceMeal>('/chef/meals', { method: 'POST', body: JSON.stringify({ title: meal.name, category: meal.category, price: meal.price, visibility: meal.status.toLowerCase(), description: meal.description, allergens: meal.allergens, ingredients: meal.ingredients ?? [] }) }) }
      } else saved = await apiRequest<WorkspaceMeal>('/chef/meals', { method: 'POST', body: JSON.stringify({ title: meal.name, category: meal.category, price: meal.price, visibility: meal.status.toLowerCase(), description: meal.description, allergens: meal.allergens, ingredients: meal.ingredients ?? [] }) })
      setData((current) => ({ ...current, chefMeals: [...current.chefMeals.filter((item) => item.id !== meal.id && item.id !== saved.id), saved] }))
      setShowMealEditor(false); setEditingMeal(undefined); onNotice('Food saved to your menu.')
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Could not save food.') }
  }

  if (showMealEditor) return <ChefMealEditor meal={editingMeal} onSave={saveMeal} onCancel={() => { setShowMealEditor(false); setEditingMeal(undefined) }} />

  if (page === 'orders') {
    const matching = data.chefOrders.filter((order) => `${order.id} ${order.customer} ${order.item} ${order.status}`.toLowerCase().includes(normalizedQuery))
    const filterMatch = (order: WorkspaceOrder) => orderFilter === 'All' || (orderFilter === 'Completed' ? order.status === 'Delivered' : order.status === orderFilter)
    const orders = matching.filter(filterMatch)
    const filters = ['All', 'New', 'Accepted', 'Preparing', 'Ready for pickup', 'Completed', 'Cancelled']
    const inProgress = data.chefOrders.filter((order) => ['Accepted', 'Preparing', 'Ready for pickup'].includes(order.status)).length
    const completedRevenue = data.chefOrders.filter((order) => order.status === 'Delivered').reduce((total, order) => total + order.total, 0)
    const dateLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
    return <><PortalHeader title="Orders" description="Accept orders and update preparation status through handoff." action={<span className="portal-chef-date">{dateLabel}</span>} />
      <div className="portal-chef-orders-stats"><PortalStats items={[{ label: 'Total orders', value: data.chefOrders.length, detail: 'All orders', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" /></svg> }, { label: 'New orders', value: data.chefOrders.filter((order) => order.status === 'New').length, detail: 'Awaiting your response', tone: 'warm', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" /></svg> }, { label: 'In progress', value: inProgress, detail: 'Accepted, preparing or ready', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> }, { label: 'Completed revenue', value: `৳${completedRevenue.toFixed(2)}`, detail: 'Completed orders only', icon: <span className="portal-chef-currency-icon">৳</span> }]} /></div>
      <PortalPanel className="chef-table portal-chef-orders-panel">
        <div className="portal-chef-table-tools"><div className="portal-filter-row" role="group" aria-label="Filter orders">{filters.map((filter) => <button type="button" key={filter} className={orderFilter === filter ? 'active' : ''} aria-pressed={orderFilter === filter} onClick={() => setOrderFilter(filter)}>{filter}</button>)}</div><span className="portal-chef-order-count"><i />{matching.length} orders</span></div>
        {ordersLoading ? <p className="portal-muted portal-order-message">Loading your orders…</p> : orders.length ? <div className="portal-chef-table-scroll"><div className="chef-data-head chef-order-columns"><span>Order</span><span>Customer & items</span><span>Pickup</span><span>Total</span><span>Status & action</span></div>{orders.map((order) => <div className="portal-chef-order-wrap" key={order.id}>
          <div className="chef-data-row chef-order-columns portal-chef-order-row"><button type="button" className="portal-chef-order-id" aria-expanded={expandedOrder === order.id} onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}>{order.id}</button><div><strong>{order.customer}</strong><small>{order.item} · {order.quantity} servings</small></div><span>{order.time}</span><strong>৳{order.total.toFixed(2)}</strong><div className="chef-row-actions"><StatusPill value={order.status === 'Delivered' ? 'Completed' : order.status} /><div className="portal-chef-order-actions">{nextOrderStatus[order.status] && <PortalAction kind="primary" disabled={updatingOrder === order.id} onClick={() => updateOrder(order.id, nextOrderStatus[order.status]!)}>{updatingOrder === order.id ? 'Saving…' : order.status === 'New' ? 'Accept order' : order.status === 'Accepted' ? 'Start preparing' : 'Mark ready'}</PortalAction>}{['New', 'Accepted', 'Preparing'].includes(order.status) && <button type="button" className="portal-chef-cancel" disabled={updatingOrder === order.id} onClick={() => { if (window.confirm(`Cancel order ${order.id}?`)) updateOrder(order.id, 'Cancelled') }}>Cancel</button>}</div></div></div>
          {expandedOrder === order.id && <div className="portal-order-details portal-chef-order-details"><div><strong>Order items</strong>{(order.items ?? []).map((item, index) => <p key={`${item.name}-${index}`}>{item.quantity} × {item.name} <span>৳{item.total.toFixed(2)}</span>{item.customization && Object.values(item.customization).some(Boolean) && <small>{Object.entries(item.customization).filter(([, value]) => value).map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}</small>}</p>)}</div><div><strong>Delivery & payment</strong><p>{order.deliveryAddress || 'No delivery address provided'}</p><small>{order.paymentMethod || 'Payment'} · {order.paymentStatus || 'Status unavailable'}</small></div></div>}
        </div>)}</div> : <PortalEmpty title={orderFilter === 'All' ? 'No orders yet' : `No ${orderFilter.toLowerCase()} orders`} text={normalizedQuery ? 'Try a different search or order status.' : 'Orders for your published meals will appear here as soon as customers check out.'} />}
      </PortalPanel></>
  }

  if (page === 'food' || page === 'food-editor') {
    const meals = data.chefMeals.filter((meal) => `${meal.name} ${meal.category}`.toLowerCase().includes(normalizedQuery))
    return <><PortalHeader title="Food & menus" description="Create, publish, pause, and edit customer-facing dishes." action={<PortalAction kind="primary" onClick={() => setShowMealEditor(true)}>+ Add food</PortalAction>} />
      <PortalPanel title="Your menu" action={<span className="portal-muted">{data.chefMeals.filter((meal) => meal.status === 'Published').length} live dishes · {data.chefMeals.length} total</span>}>
        <div className="portal-data-table"><div className="portal-table-head"><span>Dish</span><span>Category</span><span>Price</span><span>Status</span><span>Actions</span></div>
          {meals.map((meal) => <div className="portal-table-row" key={meal.id}><div><strong>{meal.name}</strong><small>Nutrition and ingredients available</small></div><span>{meal.category}</span><span>৳{meal.price.toFixed(2)}</span><StatusPill value={meal.status} /><div className="portal-row-actions"><button onClick={() => { setEditingMeal(meal); setShowMealEditor(true) }}>Edit</button><button onClick={() => { const status = meal.status === 'Published' ? 'Paused' : 'Published'; void apiRequest(`/chef/meals/${encodeURIComponent(meal.id)}`, { method: 'PATCH', body: JSON.stringify({ title: meal.name, category: meal.category, price: meal.price, visibility: status.toLowerCase() }) }).then(() => { setData((current) => ({ ...current, chefMeals: current.chefMeals.map((item) => item.id === meal.id ? { ...item, status } : item) })); onNotice(`${meal.name} is ${status.toLowerCase()}.`) }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update meal.')) }}>{meal.status === 'Published' ? 'Pause' : meal.status === 'Paused' ? 'Resume' : 'Publish'}</button><button onClick={() => { if (!window.confirm(`Delete ${meal.name}?`)) return; void apiRequest(`/chef/meals/${encodeURIComponent(meal.id)}`, { method: 'DELETE' }).then(() => { setData((current) => ({ ...current, chefMeals: current.chefMeals.filter((item) => item.id !== meal.id) })); onNotice('Food deleted.') }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not delete food.')) }}>Delete</button></div></div>)}
        </div>
      </PortalPanel></>
  }

  if (page === 'custom-requests') {
    const requests = data.customRequests.filter((request) => `${request.id} ${request.title} ${request.customer} ${request.status}`.toLowerCase().includes(normalizedQuery))
    function decide(request: WorkspaceRequest, status: WorkspaceRequest['status']) {
      setData((current) => ({ ...current, customRequests: current.customRequests.map((item) => item.id === request.id ? { ...item, status, note: responseText || item.note } : item) }))
      setResponseId(null); setResponseText(''); onNotice(`${request.id}: ${status.toLowerCase()}.`)
    }
    return <><PortalHeader title="Custom requests" description="Review customer requests and record a clear decision." />
      <div className="portal-chef-request-grid">{requests.map((request) => <PortalPanel key={request.id} className="portal-chef-request-card"><div className="portal-row-between"><StatusPill value={request.status} /><strong>{request.id}</strong></div><h2>{request.title}</h2><p>{request.customer} · {request.date}</p><p className="portal-muted">Preferred ingredients and spice selections are shared with you. Review allergy notes carefully before responding.</p>{request.note && <p className="portal-request-note">{request.note}</p>}
        {request.status === 'Pending' && <>{responseId === request.id && <label className="portal-field">Alternative details or response<textarea rows={2} value={responseText} onChange={(event) => setResponseText(event.target.value)} placeholder="Propose a safe alternative or explain the decision." /></label>}<div className="portal-inline-actions"><PortalAction kind="danger" onClick={() => decide(request, 'Declined')}>Decline</PortalAction><PortalAction onClick={() => { setResponseId(request.id); setResponseText(''); }}>Propose alternative</PortalAction><PortalAction kind="primary" onClick={() => decide(request, responseId === request.id ? 'Alternative proposed' : 'Accepted')}>{responseId === request.id ? 'Send alternative' : 'Accept request'}</PortalAction></div></>}
      </PortalPanel>)}{requests.length === 0 && <PortalEmpty title="No custom requests found" text="New requests from customers will appear here." />}</div></>
  }

  if (page === 'inventory') return <><PortalHeader title="Inventory" description="Keep meal capacity and critical ingredient stock current." />
    <div className="portal-card-grid">{data.chefInventory.filter((item) => `${item.name} ${item.quantity}`.toLowerCase().includes(normalizedQuery)).map((item) => <PortalPanel key={item.id}><div className="portal-row-between"><StatusPill value={item.quantity <= item.threshold ? 'Low stock' : 'Available'} /><span className="portal-muted">{item.name}</span></div><h2>{item.name}</h2><p>Daily meal capacity</p><div className="portal-quantity-control"><button aria-label={`Decrease ${item.name}`} onClick={() => setData((current) => ({ ...current, chefInventory: current.chefInventory.map((entry) => entry.id === item.id ? { ...entry, quantity: Math.max(0, entry.quantity - 1) } : entry) }))}>−</button><strong>{item.quantity}</strong><button aria-label={`Increase ${item.name}`} onClick={() => setData((current) => ({ ...current, chefInventory: current.chefInventory.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry) }))}>+</button><span>{item.unit}</span></div><PortalAction kind="primary" onClick={() => onNotice(`${item.name} stock saved.`)}>Save stock</PortalAction></PortalPanel>)}</div>
  </>

  if (page === 'reviews') return <><PortalHeader title="Reviews & insights" description="Understand ratings and respond to customer feedback." />
    <PortalStats items={[{ label: 'Average rating', value: '4.8', detail: '126 verified reviews' }, { label: 'Repeat customers', value: '64%', detail: '+6% this month' }, { label: 'Response rate', value: '50%', detail: '1 needs reply' }, { label: 'Food quality', value: '4.9', detail: 'Top rating topic' }]} />
    <PortalPanel title="Recent verified reviews"><div className="portal-review-list">{data.reviews.filter((review) => `${review.name} ${review.body}`.toLowerCase().includes(normalizedQuery)).map((review) => <article className="portal-review" key={review.id}><span className="portal-avatar portal-review-avatar" aria-hidden="true">{review.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div className="portal-row-between"><strong>{review.name} · {'★'.repeat(review.rating)}</strong><span>{review.id} · 14 May</span></div><p>{review.body}</p>{review.response ? <p className="portal-response">Your response: {review.response}</p> : responseId === review.id ? <form onSubmit={(event) => { event.preventDefault(); setData((current) => ({ ...current, reviews: current.reviews.map((item) => item.id === review.id ? { ...item, response: responseText } : item) })); setResponseId(null); setResponseText(''); onNotice('Your response was saved.') }}><label className="portal-field">Your response<textarea value={responseText} onChange={(event) => setResponseText(event.target.value)} required maxLength={500} /></label><PortalAction kind="primary" type="submit">Post response</PortalAction></form> : <PortalAction onClick={() => setResponseId(review.id)}>Respond</PortalAction>}</article>)}</div></PortalPanel></>

  if (page === 'category-requests') {
    function submitCategory(event: FormEvent<HTMLFormElement>) {
      event.preventDefault()
      if (!categoryName.trim() || !categoryReason.trim()) return
      setData((current) => ({ ...current, categoryRequests: [{ id: `CAT-${Date.now()}`, title: categoryName.trim(), customer: 'Asha’s Home Kitchen', date: 'Submitted just now', status: 'Under review' }, ...current.categoryRequests] }))
      setCategoryName(''); setCategoryReason(''); onNotice('Your category request was submitted for review.')
    }
    return <><PortalHeader title="Category requests" description="Request a new menu category and track approval." />
      <div className="portal-category-request-layout"><PortalPanel title="Request a new food category"><p>Explain why the category is needed and provide example dishes for administrator review.</p><form className="portal-form-grid" onSubmit={submitCategory}><label className="portal-field full">Category name<input required maxLength={60} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Regional Breads" /></label><label className="portal-field full">Reason and example dishes<textarea rows={4} required value={categoryReason} onChange={(event) => setCategoryReason(event.target.value)} placeholder="Describe the customer need and dishes you plan to add" /></label><div className="portal-form-actions full"><PortalAction kind="primary" type="submit">Submit category request</PortalAction></div></form></PortalPanel>
      <PortalPanel title="Your requests" action={<span className="portal-muted">{data.categoryRequests.length} requests</span>}>{data.categoryRequests.filter((request) => `${request.title} ${request.status}`.toLowerCase().includes(normalizedQuery)).map((request) => <div className="portal-table-row portal-category-row" key={request.id}><div><strong>{request.title}</strong><small>Submitted by your kitchen</small></div><StatusPill value={request.status} /></div>)}{data.categoryRequests.length === 0 && <PortalEmpty title="No category requests yet" text="Submitted requests will appear here." />}</PortalPanel></div>
    </>
  }

  const lowStock = data.chefInventory.filter((item) => item.quantity <= item.threshold).length
  const newRequests = data.customRequests.filter((request) => request.status === 'Pending').length
  return <><PortalHeader eyebrow="Chef portal" title={`Good morning, ${data.supplierProfile.name === 'Greenfield Supply' ? 'Asha' : data.supplierProfile.name}`} description="Today's kitchen activity, priorities, and performance." action={<PortalAction kind="primary" onClick={() => { setShowMealEditor(true); onNavigate('food') }}>+ Add food</PortalAction>} />
    <PortalStats items={[{ label: "Today's orders", value: data.chefOrders.length, detail: '+4 from yesterday · Open', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 8-9-5-9 5 9 5 9-5ZM3 8v8l9 5 9-5V8M12 13v8" /></svg> }, { label: 'Preparing now', value: data.chefOrders.filter((item) => item.status === 'Preparing').length, detail: '2 due soon · Open', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> }, { label: "Today's sales", value: '৳428', detail: '+12% this week · Open', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17 9 11l4 4 8-9M15 6h6v6" /></svg> }, { label: 'Custom requests', value: newRequests, detail: 'Need review · Open', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 4.2-8.8 10.1-8.8 10.1S3.2 13 3.2 8.8A4.3 4.3 0 0 1 12 6.6a4.3 4.3 0 0 1 8.8 2.2Z" /></svg> }]} />
    <div className="portal-chef-dashboard-grid"><PortalPanel className="portal-chef-chart-panel" title="Kitchen order status"><span className="portal-muted">Current order queue</span><div className="portal-chef-chart">{(['New', 'Accepted', 'Preparing', 'Ready for pickup'] as const).map((status) => { const count = data.chefOrders.filter((order) => order.status === status).length; const scale = data.chefOrders.length ? Math.max(8, Math.round(count / data.chefOrders.length * 100)) : 0; return <div key={status}><span style={{ height: `${scale}%` }} /><small>{status}</small></div> })}</div></PortalPanel><PortalPanel className="portal-chef-tasks" title="Needs attention"><button className="portal-chef-task" onClick={() => onNavigate('custom-requests')}><span>1</span><div><strong>{newRequests} new custom meal requests</strong><small>Review customer requests</small></div><b>→</b></button><button className="portal-chef-task" onClick={() => onNavigate('inventory')}><span>2</span><div><strong>{lowStock} low-stock items</strong><small>Review meal capacity and stock</small></div><b>→</b></button><button className="portal-chef-task" onClick={() => onNavigate('category-requests')}><span>3</span><div><strong>Category requests</strong><small>Check requests from your kitchen</small></div><b>→</b></button></PortalPanel></div>
    <div className="portal-dashboard-grid"><PortalPanel title="Recent activity" action={<PortalAction onClick={() => onNavigate('orders')}>View orders</PortalAction>}>{data.chefOrders.slice(0, 3).map((order) => <div className="portal-chef-activity-row" key={order.id}><span className="portal-chef-activity-icon">✓</span><div><strong>{order.id} · {order.customer}</strong><small>{order.item} · {order.status}</small></div><StatusPill value={order.status} /></div>)}{data.chefOrders.length === 0 && <PortalEmpty title="No recent orders" text="Orders for your menu will appear here." />}</PortalPanel><PortalPanel title="Food management" action={<PortalAction onClick={() => onNavigate('food')}>Manage menu</PortalAction>}><p>Create recipes and manage menu availability.</p>{data.chefMeals.slice(0, 2).map((meal) => <div className="portal-list-row" key={meal.id}><span><strong>{meal.name}</strong><small>{meal.status} · {meal.category}</small></span><button onClick={() => { setEditingMeal(meal); setShowMealEditor(true) }}>Manage →</button></div>)}</PortalPanel></div>
  </>
}

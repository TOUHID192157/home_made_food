import { useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from '../../../lib/api'
import { useWorkspace } from '../WorkspaceContext'
import type { WorkspaceOrder, WorkspaceProduct } from '../workspaceData'
import { PortalAction, PortalHeader, PortalPanel, PortalStats, StatusPill } from '../PortalElements'

type SupplierPortalProps = { page: string; query: string; onNotice: (message: string) => void }

function ProductEditor({ product, onSave, onCancel }: { product?: WorkspaceProduct; onSave: (product: WorkspaceProduct) => void; onCancel: () => void }) {
  const [name, setName] = useState(product?.name ?? '')
  const [category, setCategory] = useState(product?.category ?? 'Fresh produce')
  const [price, setPrice] = useState(String(product?.price ?? ''))
  const [quantity, setQuantity] = useState(String(product?.quantity ?? 0))
  const [unit, setUnit] = useState(product?.unit ?? 'kg')
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const unitPrice = Number(price)
    const stock = Number(quantity)
    if (!name.trim() || !Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isInteger(stock) || stock < 0) {
      setError('Enter a product name, a positive price, and a whole number stock quantity.')
      return
    }
    onSave({ id: product?.id ?? crypto.randomUUID(), name: name.trim(), category, price: unitPrice, quantity: stock, unit, status: product?.status ?? 'Draft' })
  }

  return <><PortalHeader title={product ? 'Edit product' : 'Add product'} description="Save a catalogue product as a draft, then publish it when it is ready." />
    <PortalPanel title="Product details"><form className="portal-form-grid" onSubmit={submit}>
      <label className="portal-field full">Product name *<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Organic basmati rice" /></label>
      <label className="portal-field">Category *<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Meat & Poultry</option><option>Fish & Seafood</option><option>Grains & Flour</option><option>Pulses & Beans</option><option>Fresh Produce</option><option>Dairy & Eggs</option><option>Oils & Pantry</option><option>Spices</option></select></label>
      <label className="portal-field">Unit price *<input required type="number" min="0.01" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label className="portal-field">Available quantity *<input required type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
      <label className="portal-field">Unit<select value={unit} onChange={(event) => setUnit(event.target.value)}><option>kg</option><option>g</option><option>litre</option><option>500 g</option><option>bunch</option><option>piece</option></select></label>
      {error && <p className="portal-error full" role="alert">{error}</p>}
      <div className="portal-form-actions full"><PortalAction type="button" onClick={onCancel}>Cancel</PortalAction><PortalAction kind="primary" type="submit">Save product draft</PortalAction></div>
    </form></PortalPanel>
  </>
}

const nextFulfillment: Partial<Record<WorkspaceOrder['status'], WorkspaceOrder['status']>> = { New: 'Accepted', Accepted: 'Preparing', Preparing: 'Ready for pickup' }

export function SupplierPortal({ page, query, onNotice }: SupplierPortalProps) {
  const { data, setData } = useWorkspace()
  const [editingProduct, setEditingProduct] = useState<WorkspaceProduct | undefined>()
  const [editing, setEditing] = useState(false)
  const [profile, setProfile] = useState(data.supplierProfile)
  const [orderDetail, setOrderDetail] = useState<string | null>(null)
  const normalizedQuery = query.trim().toLowerCase()

  useEffect(() => {
    let active = true
    void Promise.all([apiRequest<WorkspaceProduct[]>('/supplier/products'), apiRequest<WorkspaceOrder[]>('/partner/orders')]).then(([products, orders]) => { if (active) setData((current) => ({ ...current, supplierProducts: products, supplierOrders: orders })) }).catch((error) => { if (active) onNotice(error instanceof Error ? error.message : 'Could not load supplier workspace data.') })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function saveProduct(product: WorkspaceProduct) {
    const payload = { name: product.name, category: product.category, price: product.price, unit: product.unit, inventory_quantity: product.quantity, visibility: product.status.toLowerCase() }
    try {
      const exists = data.supplierProducts.some((item) => item.id === product.id)
      let saved: WorkspaceProduct
      if (exists) {
        try { saved = await apiRequest<WorkspaceProduct>(`/supplier/products/${encodeURIComponent(product.id)}`, { method: 'PATCH', body: JSON.stringify(payload) }) }
        catch { saved = await apiRequest<WorkspaceProduct>('/supplier/products', { method: 'POST', body: JSON.stringify(payload) }) }
      } else saved = await apiRequest<WorkspaceProduct>('/supplier/products', { method: 'POST', body: JSON.stringify(payload) })
      setData((current) => ({ ...current, supplierProducts: [saved, ...current.supplierProducts.filter((item) => item.id !== product.id && item.id !== saved.id)] }))
      setEditing(false); setEditingProduct(undefined); onNotice('Product saved.')
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Could not save product.') }
  }

  function updateOrder(id: string, status: WorkspaceOrder['status']) {
    void apiRequest(`/partner/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }).then(() => {
      setData((current) => ({ ...current, supplierOrders: current.supplierOrders.map((order) => order.id === id ? { ...order, status } : order) }))
      onNotice(`${id} status updated to ${status}.`)
    }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update order.'))
  }

  if (editing) return <ProductEditor product={editingProduct} onSave={saveProduct} onCancel={() => { setEditing(false); setEditingProduct(undefined) }} />

  if (page === 'products') {
    const products = data.supplierProducts.filter((product) => `${product.name} ${product.category} ${product.status}`.toLowerCase().includes(normalizedQuery))
    return <><PortalHeader title="Products" description="Create, edit, publish, and manage your grocery catalogue." action={<PortalAction kind="primary" onClick={() => setEditing(true)}>+ Add product</PortalAction>} />
      <PortalPanel title="Product catalogue"><div className="portal-filter-row">{['All products', 'Published', 'Drafts', 'Unavailable'].map((status) => <button key={status} onClick={() => status === 'All products' ? onNotice('Showing all products.') : onNotice(`Use search to find ${status.toLowerCase()} products.`)}>{status}</button>)}</div>
        <div className="portal-data-table"><div className="portal-table-head"><span>Product</span><span>Price</span><span>Stock</span><span>Status</span><span>Actions</span></div>{products.map((product) => <div className="portal-table-row" key={product.id}><div><strong>{product.name}</strong><small>{product.category} · {product.unit}</small></div><span>৳{product.price.toFixed(2)} / {product.unit}</span><span>{product.quantity} units</span><StatusPill value={product.quantity === 0 ? 'Out of stock' : product.quantity < 20 ? 'Low stock' : product.status} /><div className="portal-row-actions"><button onClick={() => { setEditingProduct(product); setEditing(true) }}>Edit</button><button onClick={() => { const status = product.status === 'Published' ? 'Draft' : 'Published'; void apiRequest(`/supplier/products/${encodeURIComponent(product.id)}`, { method: 'PATCH', body: JSON.stringify({ name: product.name, category: product.category, price: product.price, unit: product.unit, inventory_quantity: product.quantity, visibility: status.toLowerCase() }) }).then(() => { setData((current) => ({ ...current, supplierProducts: current.supplierProducts.map((item) => item.id === product.id ? { ...item, status } : item) })); onNotice(`Product ${status.toLowerCase()}.`) }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update product.')) }}>{product.status === 'Published' ? 'Disable' : 'Publish'}</button><button onClick={() => { if (!window.confirm(`Delete ${product.name}?`)) return; void apiRequest(`/supplier/products/${encodeURIComponent(product.id)}`, { method: 'DELETE' }).then(() => { setData((current) => ({ ...current, supplierProducts: current.supplierProducts.filter((item) => item.id !== product.id) })); onNotice('Product deleted.') }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not delete product.')) }}>Delete</button></div></div>)}</div>
      </PortalPanel></>
  }

  if (page === 'inventory') return <><PortalHeader title="Inventory" description="Monitor available quantities and update stock levels." action={<PortalAction kind="primary" onClick={() => onNotice('Stock update mode is ready. Edit a quantity below.')}>Update stock</PortalAction>} />
    <div className="portal-card-grid">{data.supplierProducts.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(normalizedQuery)).map((product) => <PortalPanel key={product.id}><div className="portal-row-between"><StatusPill value={product.quantity === 0 ? 'Out of stock' : product.quantity < 20 ? 'Low stock' : 'Available'} /><span>{product.category}</span></div><h2>{product.name}</h2><div className="portal-quantity-control"><button aria-label={`Decrease ${product.name} stock`} onClick={() => setData((current) => ({ ...current, supplierProducts: current.supplierProducts.map((item) => item.id === product.id ? { ...item, quantity: Math.max(0, item.quantity - 1), status: item.quantity <= 1 ? 'Unavailable' : item.status } : item) }))}>−</button><strong>{product.quantity}</strong><button aria-label={`Increase ${product.name} stock`} onClick={() => setData((current) => ({ ...current, supplierProducts: current.supplierProducts.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1, status: item.status === 'Unavailable' ? 'Published' : item.status } : item) }))}>+</button><span>units available</span></div><PortalAction kind="primary" onClick={() => onNotice(`${product.name} stock saved.`)}>Save stock</PortalAction></PortalPanel>)}</div>
  </>

  if (page === 'incoming-orders') {
    const orders = data.supplierOrders.filter((order) => `${order.id} ${order.customer} ${order.item} ${order.status}`.toLowerCase().includes(normalizedQuery))
    const selected = orders.find((order) => order.id === orderDetail)
    return <><PortalHeader title="Incoming orders" description="Confirm and fulfill grocery orders assigned to your business." />
      {selected && <PortalPanel title={`Order ${selected.id}`} action={<button className="portal-close" onClick={() => setOrderDetail(null)} aria-label="Close order details">×</button>}><p>{selected.customer} · {selected.item} · {selected.quantity} items</p><strong>৳{selected.total.toFixed(2)}</strong><div className="portal-inline-actions"><StatusPill value={selected.status} />{nextFulfillment[selected.status] && <PortalAction kind="primary" onClick={() => updateOrder(selected.id, nextFulfillment[selected.status]!)}>{selected.status === 'New' ? 'Confirm order' : selected.status === 'Accepted' ? 'Start packing' : 'Mark ready'}</PortalAction>}</div></PortalPanel>}
      <PortalPanel title="Orders"><div className="portal-filter-row">{['All orders', 'New', 'Confirmed', 'Ready'].map((status) => <span key={status}>{status}</span>)}</div><div className="portal-data-table"><div className="portal-table-head"><span>Order</span><span>Buyer</span><span>Items</span><span>Total</span><span>Status & action</span></div>{orders.map((order) => <div className="portal-table-row" key={order.id}><strong>{order.id}</strong><span>{order.customer}</span><span>{order.quantity} items</span><span>৳{order.total.toFixed(2)}</span><div><StatusPill value={order.status === 'Preparing' ? 'Packing' : order.status === 'Accepted' ? 'Confirmed' : order.status} /><button className="portal-text-button" onClick={() => setOrderDetail(order.id)}>View →</button></div></div>)}</div></PortalPanel>
    </>
  }

  if (page === 'sales') return <><PortalHeader title="Sales summary" description="Review sample sales performance and product demand." /><PortalStats items={[{ label: 'Gross sales', value: '৳3,284', detail: 'Sample month' }, { label: 'Orders fulfilled', value: 96, detail: '+8 this week' }, { label: 'Average order', value: '৳34.20', detail: 'Across products' }, { label: 'Fulfillment rate', value: '97.8%', detail: 'Sample data' }]} /><PortalPanel title="Sales over time"><p>Prototype data, not actual analytics</p><div className="portal-chart" role="img" aria-label="Illustrative sales trend for seven weeks">{[35, 52, 44, 68, 58, 84, 74].map((height, index) => <div key={index} style={{ height: `${height}%` }}><span>W{index + 1}</span></div>)}</div><small>Sample month · all values are illustrative</small></PortalPanel></>

  if (page === 'profile') return <><PortalHeader title="Supplier profile" description="Manage your business information, service area, and availability." />
    <PortalPanel title="Business information"><form className="portal-form-grid" onSubmit={(event) => { event.preventDefault(); setData((current) => ({ ...current, supplierProfile: profile })); onNotice('Supplier profile changes saved.') }}>
      <label className="portal-field">Business name<input required value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></label>
      <label className="portal-field">Contact email<input required type="email" value={profile.email} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} /></label>
      <label className="portal-field">Phone number<input value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
      <label className="portal-field">Service area<input required value={profile.area} onChange={(event) => setProfile((current) => ({ ...current, area: event.target.value }))} /></label>
      <label className="portal-field full">Business description<textarea rows={4} maxLength={500} value={profile.description} onChange={(event) => setProfile((current) => ({ ...current, description: event.target.value }))} /></label>
      <div className="portal-form-actions full"><PortalAction type="button" onClick={() => setProfile(data.supplierProfile)}>Cancel</PortalAction><PortalAction kind="primary" type="submit">Save changes</PortalAction></div>
    </form></PortalPanel>
  </>

  const published = data.supplierProducts.filter((product) => product.status === 'Published').length
  const lowStock = data.supplierProducts.filter((product) => product.quantity < 20).length
  return <><PortalHeader eyebrow="Supplier portal" title="Inventory, products, and fulfillment at a glance." description="Manage catalogue availability and keep orders moving." action={<PortalAction kind="primary" onClick={() => { setEditing(true) }}>+ Add product</PortalAction>} />
    <PortalStats items={[{ label: 'Published products', value: published, detail: '3 drafts · Open' }, { label: 'Low stock', value: lowStock, detail: 'Needs attention · Open' }, { label: 'Incoming orders', value: data.supplierOrders.length, detail: 'New · Open' }, { label: 'Sales this month', value: '৳3,284', detail: '+6.4%' }]} />
    <div className="portal-dashboard-grid"><PortalPanel title="Fulfillment queue" action={<PortalAction onClick={() => onNotice('Open Incoming orders from the workspace navigation.')}>View orders →</PortalAction>}>{data.supplierOrders.slice(0, 3).map((order) => <div className="portal-list-row" key={order.id}><span><strong>{order.id} · {order.quantity} items</strong><small>{order.status === 'New' ? 'Confirm by 11:45 AM' : 'Preparing for dispatch'}</small></span><StatusPill value={order.status} /></div>)}</PortalPanel><PortalPanel title="Stock alerts" action={<PortalAction onClick={() => onNotice('Open Inventory to update stock quantities.')}>Manage stock →</PortalAction>}>{data.supplierProducts.filter((product) => product.quantity < 20).map((product) => <div className="portal-list-row" key={product.id}><span><strong>{product.name}</strong><small>{product.quantity} units available</small></span><StatusPill value={product.quantity === 0 ? 'Out of stock' : 'Low stock'} /></div>)}</PortalPanel></div>
  </>
}

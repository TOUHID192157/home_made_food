import { useEffect, useMemo, useState } from 'react'
import { type GroceryProduct } from './groceryData'
import { fetchGroceryProducts } from './groceryProductService'

export type GroceryCartEntry = {
  id: string
  name: string
  unit: string
  price: number
  quantity: number
}

type GroceryMarketplaceProps = {
  cart: GroceryCartEntry[]
  onAddToCart: (product: GroceryProduct) => void
  onChangeQuantity: (productId: string, difference: number) => void
  onRemoveFromCart: (productId: string) => void
  onOpenList: () => void
  onNotice: (message: string) => void
}

function ProductDetailsDialog({ product, inCart, onClose, onAdd, onRemove }: {
  product: GroceryProduct
  inCart: boolean
  onClose: () => void
  onAdd: () => void
  onRemove: () => void
}) {
  const unavailable = product.stock === 'Unavailable'

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="product-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close product details">×</button>
        <img src={product.image} alt={product.name} />
        <div className="dialog-body">
          <span className={`stock-badge ${unavailable ? 'warm' : 'success'}`}>{product.stock}</span>
          <span className="eyebrow">{product.category}</span>
          <h2 id="product-detail-title">{product.name}</h2>
          <p className="description">{product.unit} · {product.supplier} · Illustrative price and nutrition data.</p>
          <div className="detail-facts"><div><span>Unit price</span><strong>৳{product.price.toFixed(2)}</strong></div><div><span>Nutrition</span><strong>{product.nutritionNote}</strong></div></div>
          <section className="detail-ingredients"><h3>Product information</h3><p>Review the package label for ingredient, allergen, and cross-contact details. Contact the supplier if you need more information.</p></section>
          <p className="medical-note">Nutrition information is illustrative and is not medical advice.</p>
          <button className="button primary" disabled={unavailable} onClick={inCart ? onRemove : onAdd}>{unavailable ? 'Currently unavailable' : inCart ? 'Remove from cart' : 'Add to cart'}</button>
        </div>
      </section>
    </div>
  )
}

function GroceryCartDialog({ cart, products, onClose, onChangeQuantity, onRemove }: {
  cart: GroceryCartEntry[]
  products: GroceryProduct[]
  onClose: () => void
  onChangeQuantity: GroceryMarketplaceProps['onChangeQuantity']
  onRemove: GroceryMarketplaceProps['onRemoveFromCart']
}) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="cart-dialog" role="dialog" aria-modal="true" aria-labelledby="grocery-cart-title">
        <div className="cart-dialog-head"><div><span className="eyebrow">Fresh pantry</span><h2 id="grocery-cart-title">Your grocery cart</h2></div><button className="dialog-close inline-close" onClick={onClose} aria-label="Close grocery cart">×</button></div>
        {cart.length ? <>
          <ul className="cart-dialog-items">{cart.map((item) => <li key={item.id}><img src={products.find((product) => product.id === item.id)?.image} alt="" /><div className="cart-dialog-name"><strong>{item.name}</strong><small>৳{item.price.toFixed(2)} · {item.unit}</small></div><div className="quantity-control"><button aria-label={`Decrease ${item.name}`} onClick={() => onChangeQuantity(item.id, -1)}>−</button><span>{item.quantity}</span><button aria-label={`Increase ${item.name}`} onClick={() => onChangeQuantity(item.id, 1)}>＋</button></div><button className="remove-button" aria-label={`Remove ${item.name}`} onClick={() => onRemove(item.id)}>×</button></li>)}</ul>
          <div className="cart-subtotal"><span>Subtotal</span><strong>৳{subtotal.toFixed(2)}</strong></div>
          <p className="cart-note">Prices shown are illustrative. Delivery and checkout are not available in this prototype.</p>
        </> : <div className="empty-cart"><span aria-hidden="true">♧</span><h3>Your cart is empty</h3><p>Add available products from the grocery catalogue.</p></div>}
        <button className="button secondary cart-continue" onClick={onClose}>Continue shopping</button>
      </section>
    </div>
  )
}

export function GroceryMarketplacePage({ cart, onAddToCart, onChangeQuantity, onRemoveFromCart, onOpenList, onNotice }: GroceryMarketplaceProps) {
  const [products, setProducts] = useState<GroceryProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<GroceryProduct | null>(null)
  const [showCart, setShowCart] = useState(false)
  useEffect(() => {
    let active = true

    void fetchGroceryProducts()
      .then((loadedProducts) => {
        if (active) setProducts(loadedProducts)
      })
      .catch(() => {
        if (active) {
          setProducts([])
          setLoadError(true)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [retryCount])

  const categories = useMemo(() => ['All', ...new Set(products.map((product) => product.category))], [products])
  const visibleProducts = useMemo(() => products.filter((product) =>
    (category === 'All' || product.category === category) && product.name.toLowerCase().includes(query.trim().toLowerCase()),
  ), [category, products, query])
  const cartCount = cart.reduce((count, item) => count + item.quantity, 0)

  function retryProductLoad() {
    setLoading(true)
    setLoadError(false)
    setRetryCount((count) => count + 1)
  }

  return (
    <main className="page grocery-marketplace-page">
      <div className="page-intro grocery-marketplace-intro">
        <div><span className="eyebrow">Fresh pantry</span><h1 className="page-title">Grocery marketplace</h1><p>Shop published products from approved suppliers and platform-managed inventory. Prices and nutrition values are illustrative.</p></div>
        <div className="grocery-page-actions"><button className="text-link" onClick={onOpenList}>Open my grocery list <span aria-hidden="true">→</span></button><button className="button primary" onClick={() => setShowCart(true)}><svg className="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h2l2.3 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20.5 7H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg> Grocery cart ({cartCount})</button></div>
      </div>

      <section className="diet-entry grocery-planner-promo">
        <span className="diet-entry-icon" aria-hidden="true">♧</span>
        <div><span className="badge light">Personalized planning · illustrative</span><h2>Create Your Personal Diet Plan</h2><p>Build a meal plan around your dietary needs, food preferences, and fitness goals.</p></div>
        <div className="diet-entry-actions"><button className="button light" onClick={() => onNotice('Diet planning will be available in a later app phase.')}>Create Diet Plan</button><button className="button secondary" onClick={() => onNotice('No saved diet plans are available yet.')}>View My Diet Plans</button><button className="button ghost light-ghost" onClick={onOpenList}>Generate Grocery List</button></div>
      </section>

      <div className="grocery-search-row"><label className="search-field"><span className="search-symbol" aria-hidden="true">⌕</span><input aria-label="Search groceries" placeholder="Search raw ingredients" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button className="clear-search" onClick={() => setQuery('')} aria-label="Clear grocery search">×</button>}</label><span className="grocery-result-count">{loading ? 'Loading products…' : loadError ? 'Products unavailable' : `${visibleProducts.length} products`}</span></div>
      <div className="grocery-categories" aria-label="Grocery categories">{categories.map((item) => <button className={`chip ${category === item ? 'active' : ''}`} onClick={() => setCategory(item)} key={item}>{item}</button>)}</div>

      {loading ? <div className="catalog-state" role="status"><span className="catalog-spinner" aria-hidden="true" /><p>Loading groceries…</p></div>
        : loadError ? <div className="catalog-state catalog-error" role="alert"><h2>We couldn’t load groceries</h2><p>Check your connection and try again.</p><button className="button secondary" onClick={retryProductLoad}>Retry</button></div>
          : products.length === 0 ? <div className="catalog-state"><h2>No grocery products available yet</h2><p>Check back later for products in the marketplace.</p></div>
            : visibleProducts.length ? <div className="grocery-grid">{visibleProducts.map((product) => {
        const unavailable = product.stock === 'Unavailable'
        const cartItem = cart.find((item) => item.id === product.id)
        const nutritionIncomplete = product.nutritionNote === 'Nutrition data incomplete'
        const nutritionText = nutritionIncomplete ? 'Insufficient nutrition information' : 'Review nutrition and allergen information'
        return <article className="customer-product" key={product.id}>
          <div className="grocery-visual"><img src={product.image} alt={`${product.name} grocery product`} loading="lazy" /><span className={`stock-badge ${unavailable ? 'warm' : 'success'}`}>{product.stock}</span></div>
          <div className="customer-product-body"><span className="eyebrow">{product.category}</span><h2 className="card-title">{product.name}</h2><span className="muted">{product.unit} · {product.supplier}</span>
            <div className="nutrition-inline">{product.nutritionNote}</div>
            <div className={`dietary-warning compact ${nutritionIncomplete ? 'missing' : 'general-warning'}`}><span className="warning-icon" aria-hidden="true">{nutritionIncomplete ? '!' : 'i'}</span><div><b>{nutritionIncomplete ? 'Insufficient information' : 'Check product details'}</b><span>{nutritionText}</span></div></div>
            <button className="text-link product-details-link" onClick={() => setSelectedProduct(product)}>View details</button>
            <div className="product-actions"><strong>৳{product.price.toFixed(2)} <small>/ {product.unit}</small></strong><button className={`button ${cartItem ? 'secondary' : 'primary'}`} disabled={unavailable} onClick={() => { if (cartItem) { onRemoveFromCart(product.id); onNotice(`${product.name} removed from cart`) } else { onAddToCart(product); onNotice(`${product.name} added to cart`) } }}>{unavailable ? 'Unavailable' : cartItem ? 'Remove' : 'Add to cart'}</button></div>
          </div>
        </article>
      })}</div> : <div className="empty-state"><span className="empty-search-icon" aria-hidden="true">⌕</span><h2>No grocery items found</h2><p>Try another search or choose a different category.</p><button className="button secondary" onClick={() => { setQuery(''); setCategory('All') }}>Clear filters</button></div>}

      {selectedProduct && <ProductDetailsDialog product={selectedProduct} inCart={cart.some((item) => item.id === selectedProduct.id)} onClose={() => setSelectedProduct(null)} onAdd={() => { onAddToCart(selectedProduct); onNotice(`${selectedProduct.name} added to cart`) }} onRemove={() => { onRemoveFromCart(selectedProduct.id); onNotice(`${selectedProduct.name} removed from cart`) }} />}
      {showCart && <GroceryCartDialog cart={cart} products={products} onClose={() => setShowCart(false)} onChangeQuantity={onChangeQuantity} onRemove={onRemoveFromCart} />}
    </main>
  )
}

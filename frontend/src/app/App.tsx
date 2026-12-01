import { useEffect, useState } from 'react'
import { ExploreFoodPage } from '../features/explore-food/ExploreFoodPage'
import { GroceryMarketplacePage, type GroceryCartEntry } from '../features/grocery-list/GroceryMarketplacePage'
import { type GroceryProduct } from '../features/grocery-list/groceryData'
import { GroceryListPage } from '../features/grocery-list/GroceryListPage'
import { AuthDialog } from '../features/auth/AuthDialog'
import { useAuth } from '../contexts/auth-context'
import { WorkspaceProvider } from '../features/workspaces/WorkspaceContext'
import { PortalLayout } from '../features/workspaces/PortalLayout'
import { CustomerPortal } from '../features/workspaces/customer/CustomerPortal'
import { ChefPortal } from '../features/workspaces/chef/ChefPortal'
import { SupplierPortal } from '../features/workspaces/supplier/SupplierPortal'
import { DeliveryPortal } from '../features/workspaces/delivery/DeliveryPortal'
import { AdminPortal } from '../features/workspaces/admin/AdminPortal'
import type { WorkspaceRole } from '../types/roles'
import type { GroceryItem, Ingredient } from '../features/grocery-list/types'
import '../styles/App.css'

type Page = 'explore' | 'groceries' | 'grocery-list'

const STORAGE_KEY = 'home-made-food-grocery-list'

function isGroceryItem(value: unknown): value is GroceryItem {
  if (typeof value !== 'object' || value === null) return false

  const item = value as Partial<GroceryItem>
  return typeof item.id === 'string'
    && typeof item.name === 'string'
    && item.name.trim().length > 0
    && typeof item.quantity === 'number'
    && Number.isFinite(item.quantity)
    && item.quantity > 0
    && typeof item.unit === 'string'
    && item.unit.trim().length > 0
    && typeof item.checked === 'boolean'
}

function readSavedItems(): GroceryItem[] {
  try {
    const savedItems = localStorage.getItem(STORAGE_KEY)
    if (!savedItems) return []

    const parsed: unknown = JSON.parse(savedItems)
    return Array.isArray(parsed) ? parsed.filter(isGroceryItem) : []
  } catch {
    return []
  }
}

function App() {
  const [page, setPage] = useState<Page>('explore')
  const [items, setItems] = useState<GroceryItem[]>(readSavedItems)
  const [cart, setCart] = useState<GroceryCartEntry[]>([])
  const [notice, setNotice] = useState('')
  const [authDialogOpen, setAuthDialogOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { user, profile, loading: authLoading, profileLoading, profileError, signOut } = useAuth()
  const [portalPage, setPortalPage] = useState('home')
  const [portalSearch, setPortalSearch] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // The list still works for this session if browser storage is unavailable.
    }
  }, [items])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [notice])

  function addIngredients(ingredients: Ingredient[], mealName: string) {
    setItems((currentItems) => {
      const updatedItems = [...currentItems]

      for (const ingredient of ingredients) {
        const existingIndex = updatedItems.findIndex(
          (item) => item.name.toLowerCase() === ingredient.name.toLowerCase() && item.unit === ingredient.unit,
        )

        if (existingIndex >= 0) {
          const existingItem = updatedItems[existingIndex]
          updatedItems[existingIndex] = {
            ...existingItem,
            quantity: existingItem.quantity + ingredient.quantity,
            checked: false,
          }
        } else {
          updatedItems.push({ ...ingredient, id: crypto.randomUUID(), checked: false })
        }
      }

      return updatedItems
    })
    setNotice(`Ingredients for ${mealName} added to your list`)
  }

  function addItem(name: string) {
    const cleanedName = name.trim()
    if (!cleanedName) return

    setItems((currentItems) => {
      const existingItem = currentItems.find(
        (item) => item.name.toLowerCase() === cleanedName.toLowerCase() && item.unit === 'item',
      )

      if (existingItem) {
        return currentItems.map((item) =>
          item.id === existingItem.id ? { ...item, quantity: item.quantity + 1, checked: false } : item,
        )
      }

      return [...currentItems, { id: crypto.randomUUID(), name: cleanedName, quantity: 1, unit: 'item', checked: false }]
    })
    setNotice(`${cleanedName} added to your list`)
  }

  function addToCart(product: GroceryProduct) {
    setCart((currentCart) => {
      const existingItem = currentCart.find((item) => item.id === product.id)
      if (existingItem) {
        return currentCart.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
      }

      return [...currentCart, { id: product.id, name: product.name, unit: product.unit, price: product.price, quantity: 1 }]
    })
  }

  function changeCartQuantity(productId: string, difference: number) {
    setCart((currentCart) => currentCart
      .map((item) => item.id === productId ? { ...item, quantity: item.quantity + difference } : item)
      .filter((item) => item.quantity > 0))
  }

  function removeFromCart(productId: string) {
    setCart((currentCart) => currentCart.filter((item) => item.id !== productId))
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      setNotice('You are signed out.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not sign out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  function handleAuthenticated(message: string) {
    setAuthDialogOpen(false)
    setNotice(message)
  }

  const itemCount = cart.reduce((total, item) => total + item.quantity, 0)

  if (authLoading) return <div className="portal-loading" role="status">Restoring your secure session…</div>
  if (!user) return <AuthDialog onAuthenticated={handleAuthenticated} />
  if (user && profileLoading) return <div className="portal-loading" role="status">Loading your workspace…</div>
  if (user && profile) {
    if (profile.status !== 'active') return <div className="portal-access-state"><span className="brand-mark">H</span><h1>{profile.status === 'pending' ? 'Your account is under review' : 'This account is currently unavailable'}</h1><p>{profile.status === 'pending' ? 'An administrator must approve your partner account. After approval, sign out and sign in again to open your workspace.' : 'Contact the Home Made Food team if you think this is a mistake.'}</p><button className="button secondary" onClick={() => void handleSignOut()}>Sign out</button></div>
    const role = profile.role as WorkspaceRole
    return <WorkspaceProvider userId={user.id}><PortalLayout role={role} displayName={profile.displayName || user.email || 'Home cook'} activePage={portalPage} onNavigate={(next) => { setPortalPage(next); setPortalSearch('') }} onSignOut={() => void handleSignOut()} searchValue={portalSearch} onSearch={setPortalSearch}>
      {role === 'customer' && <CustomerPortal key={portalPage} page={portalPage} query={portalSearch} displayName={profile.displayName || 'Home cook'} email={user.email} onNavigate={setPortalPage} onSearch={setPortalSearch} onNotice={setNotice} />}
      {role === 'chef' && <ChefPortal page={portalPage} query={portalSearch} onNavigate={setPortalPage} onNotice={setNotice} />}
      {role === 'supplier' && <SupplierPortal page={portalPage} query={portalSearch} onNotice={setNotice} />}
      {role === 'delivery' && <DeliveryPortal page={portalPage} query={portalSearch} onNotice={setNotice} />}
      {role === 'admin' && <AdminPortal page={portalPage} query={portalSearch} onNotice={setNotice} />}
      {notice && <div className="toast" role="status">{notice}</div>}
    </PortalLayout></WorkspaceProvider>
  }
  if (user && profileError) return <div className="portal-access-state"><h1>Workspace unavailable</h1><p>{profileError}</p><button className="button secondary" onClick={() => void handleSignOut()}>Sign out</button></div>
  if (user && !profile) return <div className="portal-access-state"><h1>Workspace profile unavailable</h1><p>Your account is signed in, but its workspace profile could not be loaded. Check the Supabase workspace migration and profile policies, then reload this page.</p><button className="button secondary" onClick={() => void handleSignOut()}>Sign out</button></div>

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#explore" onClick={() => setPage('explore')} aria-label="Home Made Food home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>Home Made <strong>Food</strong></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={page === 'explore' ? 'active' : ''} onClick={() => setPage('explore')}>Explore Food</button>
          <button className={page === 'groceries' || page === 'grocery-list' ? 'active' : ''} onClick={() => setPage('groceries')}>
            Grocery <span className="nav-count">{itemCount}</span>
          </button>
        </nav>
        <span className="header-note">Good food, made close to home</span>
        <div className="header-auth-controls">
          {authLoading ? <span className="auth-loading-label" role="status">Checking account…</span> : user ? <>
            <span className="header-user-email" title={user.email ?? 'Authenticated account'}>{user.email ?? 'Authenticated account'}</span>
            <button className="button secondary header-auth-button" onClick={handleSignOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Log out'}
            </button>
          </> : <button className="button secondary header-auth-button" onClick={() => setAuthDialogOpen(true)}>Log in / Sign up</button>}
        </div>
      </header>

      {page === 'explore' ? (
        <ExploreFoodPage onAddIngredients={addIngredients} />
      ) : page === 'groceries' ? (
        <GroceryMarketplacePage
          cart={cart}
          onAddToCart={addToCart}
          onChangeQuantity={changeCartQuantity}
          onRemoveFromCart={removeFromCart}
          onOpenList={() => setPage('grocery-list')}
          onNotice={setNotice}
        />
      ) : (
        <GroceryListPage items={items} setItems={setItems} onAddItem={addItem} onExplore={() => setPage('explore')} />
      )}

      {notice && <div className="toast" role="status">{notice}</div>}
      {authDialogOpen && <AuthDialog onClose={() => setAuthDialogOpen(false)} onAuthenticated={handleAuthenticated} />}
    </div>
  )
}

export default App

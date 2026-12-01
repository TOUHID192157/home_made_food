import type { ReactNode } from 'react'
import type { WorkspaceRole } from '../../types/roles'
import { workspaceRoleLabels } from '../../types/roles'
import { useWorkspace } from './WorkspaceContext'

export type PortalPage = { id: string; label: string; count?: number }

// eslint-disable-next-line react-refresh/only-export-components
export const portalPages: Record<WorkspaceRole, PortalPage[]> = {
  customer: [
    { id: 'home', label: 'Home' }, { id: 'explore', label: 'Explore food' }, { id: 'groceries', label: 'Groceries' },
    { id: 'diet-plan', label: 'Diet plans' }, { id: 'health', label: 'Health' }, { id: 'orders', label: 'My orders' },
    { id: 'subscriptions', label: 'Subscriptions' }, { id: 'grocery-list', label: 'Grocery list' },
    { id: 'favorites', label: 'Favorites' }, { id: 'profile', label: 'Profile' },
  ],
  chef: [
    { id: 'overview', label: 'Overview' }, { id: 'orders', label: 'Orders' }, { id: 'food', label: 'Food & menus' },
    { id: 'custom-requests', label: 'Custom requests', count: 2 }, { id: 'inventory', label: 'Inventory' },
    { id: 'reviews', label: 'Reviews & insights' }, { id: 'category-requests', label: 'Category requests' },
  ],
  supplier: [
    { id: 'overview', label: 'Overview' }, { id: 'products', label: 'Products' }, { id: 'inventory', label: 'Inventory' },
    { id: 'incoming-orders', label: 'Incoming orders', count: 5 }, { id: 'sales', label: 'Sales summary' }, { id: 'profile', label: 'Supplier profile' },
  ],
  delivery: [
    { id: 'overview', label: 'Overview' }, { id: 'assigned-orders', label: 'Assigned orders', count: 3 },
    { id: 'completed', label: 'Completed deliveries' }, { id: 'history', label: 'Delivery history' }, { id: 'profile', label: 'Profile & availability' },
  ],
  admin: [
    { id: 'overview', label: 'Overview' }, { id: 'users', label: 'Users' }, { id: 'chef-approvals', label: 'Chef approvals', count: 2 },
    { id: 'categories', label: 'Food categories' }, { id: 'groceries', label: 'Groceries' }, { id: 'complaints', label: 'Orders & complaints', count: 3 },
    { id: 'partners', label: 'Partners' }, { id: 'settings', label: 'Audit & settings' },
  ],
}

type PortalLayoutProps = {
  role: WorkspaceRole
  displayName: string
  activePage: string
  onNavigate: (page: string) => void
  onSignOut: () => void
  searchValue: string
  onSearch: (value: string) => void
  children: ReactNode
  actions?: ReactNode
}

export function PortalLayout({ role, displayName, activePage, onNavigate, onSignOut, searchValue, onSearch, children, actions }: PortalLayoutProps) {
  const pages = portalPages[role]
  const { data } = useWorkspace()
  const cartCount = role === 'customer' ? data.customerCart.reduce((count, item) => count + item.quantity, 0) : 0
  const chefAlertCount = data.chefOrders.filter((order) => order.status === 'New').length + data.customRequests.filter((request) => request.status === 'Pending').length
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  if (role === 'customer') {
    const navigation = pages.filter((page) => ['home', 'explore', 'groceries', 'diet-plan', 'health', 'orders'].includes(page.id))
    return (
      <div className="market-customer-shell">
        <header className="market-header">
          <button className="market-brand" onClick={() => onNavigate('home')} aria-label="Home Made Food home"><span className="market-brand-mark">H</span><span>Home Made <b>Food</b></span></button>
          <nav className="market-nav" aria-label="Main navigation">
            {navigation.map((page) => <button key={page.id} className={activePage === page.id ? 'active' : ''} onClick={() => onNavigate(page.id)}>{page.label}</button>)}
          </nav>
          <div className="market-actions">
            <button className="market-icon-button" aria-label="Favorites" title="Favorites" onClick={() => onNavigate('favorites')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 4.2-8.8 10.1-8.8 10.1S3.2 13 3.2 8.8A4.3 4.3 0 0 1 12 6.6a4.3 4.3 0 0 1 8.8 2.2Z" /></svg></button>
            <button className="market-icon-button market-cart-button" aria-label={`Cart with ${cartCount} items`} title="Cart" onClick={() => onNavigate('cart')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.1 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L21 8H6" /><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg>{cartCount > 0 && <span>{cartCount}</span>}</button>
            <button className="market-avatar" aria-label="Your profile" onClick={() => onNavigate('profile')}>{initials || 'U'}</button>
            <button className="market-sign-out" onClick={onSignOut}>Sign out</button>
          </div>
        </header>
        <main className="portal-main portal-market-main">{children}</main>
      </div>
    )
  }

  return (
    <div className={`portal-shell portal-${role} ${role === 'chef' ? 'chef-workspace' : ''}`}>
      <aside className="portal-sidebar">
        <a className="portal-brand" href="#home" onClick={(event) => { event.preventDefault(); onNavigate('overview') }}>
          <span className="portal-brand-mark">H</span><span>Home Made <strong>Food</strong></span>
        </a>
        <div className="portal-role-label">{workspaceRoleLabels[role].toUpperCase()} PORTAL</div>
        <nav className="portal-nav" aria-label={`${workspaceRoleLabels[role]} workspace`}>
          {pages.map((page) => (
            <button key={page.id} data-page={page.id} className={activePage === page.id ? 'active' : ''} onClick={() => onNavigate(page.id)}>
              <span>{page.label}</span>{page.count !== undefined && <span className="portal-nav-count">{page.count}</span>}
            </button>
          ))}
        </nav>
        <div className="portal-sidebar-bottom">
          <div className="portal-user"><span className="portal-avatar">{initials || 'U'}</span><span><strong>{displayName}</strong><small>{workspaceRoleLabels[role]}</small></span></div>
          <button className="portal-switch-role" onClick={onSignOut}>Switch role</button>
          <button className="portal-sign-out" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>
      <div className="portal-content">
        <header className="portal-topbar">
          <label className="portal-search"><span aria-hidden="true">⌕</span><input aria-label={`Search ${activePage}`} value={searchValue} onChange={(event) => onSearch(event.target.value)} placeholder={`Search ${activePage.replaceAll('-', ' ')}...`} />{searchValue && <button onClick={() => onSearch('')} aria-label="Clear search">×</button>}</label>
          <div className="portal-top-actions">{actions}{role === 'chef' ? <><button className="portal-icon-button portal-chef-notifications" aria-label={`${chefAlertCount} notifications`} title="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>{chefAlertCount > 0 && <span>{chefAlertCount}</span>}</button><button className="portal-chef-add-food" onClick={() => onNavigate('food')}>+ Add food</button><button className="portal-chef-top-switch" onClick={onSignOut}>Switch role</button></> : <><button className="portal-icon-button" aria-label="Notifications" title="Notifications">♧</button><button className="portal-top-avatar" aria-label={`${displayName} account`}>{initials || 'U'}</button></>}</div>
        </header>
        <main className="portal-main"><div className="portal-demo-note"><strong>Workspace demo</strong><span>Role workflow changes are saved in this browser. Checkout and payments are simulated.</span></div>{children}</main>
      </div>
    </div>
  )
}

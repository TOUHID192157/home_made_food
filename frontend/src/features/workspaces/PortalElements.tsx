import type { ReactNode } from 'react'

export function PortalHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="portal-page-head"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="portal-page-actions">{action}</div>}</div>
}

export function PortalStats({ items }: { items: Array<{ label: string; value: string | number; detail: string; tone?: string; icon?: ReactNode }> }) {
  return <div className="portal-stat-grid">{items.map((item) => <article className={`portal-stat-card ${item.tone ?? ''}`} key={item.label}>{item.icon && <span className="portal-stat-icon">{item.icon}</span>}<span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small></article>)}</div>
}

export function StatusPill({ value }: { value: string }) {
  const tone = /published|active|accepted|ready|delivered|approved|available|resolved/i.test(value) ? 'success' : /draft|pending|new|review|preparing|investigat|low|requested|pickup/i.test(value) ? 'warm' : /suspended|declined|cancelled|unavailable|rejected|high/i.test(value) ? 'danger' : 'neutral'
  return <span className={`portal-status ${tone}`}>{value}</span>
}

export function PortalPanel({ title, children, action, className = '' }: { title?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return <section className={`portal-panel ${className}`}>
    {(title || action) && <div className="portal-panel-head">{title && <h2>{title}</h2>}{action}</div>}
    {children}
  </section>
}

export function PortalEmpty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="portal-empty"><span aria-hidden="true">⌕</span><h2>{title}</h2><p>{text}</p>{action}</div>
}

export function PortalAction({ children, kind = 'secondary', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'danger' }) {
  return <button className={`button portal-button ${kind}`} {...props}>{children}</button>
}

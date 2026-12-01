import { useEffect, useState } from 'react'
import { apiRequest } from '../../../lib/api'
import type { WorkspaceOrder } from '../workspaceData'
import { useWorkspace } from '../WorkspaceContext'
import { PortalAction, PortalEmpty, PortalHeader, PortalPanel, PortalStats, StatusPill } from '../PortalElements'

type DeliveryPortalProps = { page: string; query: string; onNotice: (message: string) => void }

const deliveryStatus: Partial<Record<WorkspaceOrder['status'], WorkspaceOrder['status']>> = {
  'Ready for pickup': 'Out for delivery', 'Out for delivery': 'Delivered',
}
const deliveryAction: Partial<Record<WorkspaceOrder['status'], string>> = {
  'Ready for pickup': 'Start delivery', 'Out for delivery': 'Confirm delivered',
}
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function DeliveryPortal({ page, query, onNotice }: DeliveryPortalProps) {
  const { data, setData } = useWorkspace()
  const [profile, setProfile] = useState(data.deliveryProfile)
  const [filter, setFilter] = useState('Active')
  const [details, setDetails] = useState<WorkspaceOrder | null>(null)
  const normalizedQuery = query.trim().toLowerCase()

  useEffect(() => {
    let active = true
    void apiRequest<WorkspaceOrder[]>('/partner/orders').then((orders) => { if (active) setData((current) => ({ ...current, deliveryOrders: orders.filter((order) => order.status !== 'Delivered'), deliveryHistory: [...orders.filter((order) => order.status === 'Delivered'), ...current.deliveryHistory.filter((order) => order.status === 'Delivered')] })) }).catch((error) => { if (active) onNotice(error instanceof Error ? error.message : 'Could not load delivery orders.') })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateStatus(order: WorkspaceOrder) {
    const status = deliveryStatus[order.status]
    if (!status) return
    void apiRequest(`/partner/orders/${encodeURIComponent(order.id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }).then(() => {
      if (status === 'Delivered') setData((current) => ({ ...current, deliveryOrders: current.deliveryOrders.filter((item) => item.id !== order.id), deliveryHistory: [{ ...order, status }, ...current.deliveryHistory] }))
      else setData((current) => ({ ...current, deliveryOrders: current.deliveryOrders.map((item) => item.id === order.id ? { ...item, status } : item) }))
      setDetails(null); onNotice(`${order.id} updated: ${status}.`)
    }).catch((error) => onNotice(error instanceof Error ? error.message : 'Could not update delivery status.'))
  }

  if (page === 'assigned-orders') {
    const orders = data.deliveryOrders.filter((order) => (filter === 'All' || order.status !== 'Delivered') && `${order.id} ${order.customer} ${order.partner} ${order.status}`.toLowerCase().includes(normalizedQuery))
    return <><PortalHeader title="Assigned orders" description="Progress each assigned order from pickup through delivery." action={<StatusPill value={data.deliveryProfile.available ? 'Available' : 'Unavailable'} />} />
      <PortalPanel><div className="portal-filter-row">{['Active', 'All', 'Heading to pickup', 'Picked up', 'Out for delivery'].map((value) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value}</button>)}</div>
        {details && <div className="portal-order-detail"><div className="portal-row-between"><h2>{details.id}</h2><button className="portal-close" onClick={() => setDetails(null)} aria-label="Close delivery details">×</button></div><StatusPill value={details.status} /><div className="portal-detail-grid"><div><small>Pickup</small><strong>{details.partner}</strong><span>{details.time}</span></div><div><small>Drop-off</small><strong>{details.customer}</strong><span>Route details shared for this assignment.</span></div></div><div className="portal-sealed-note">Items: sealed food package · Customer payment: prepaid through the marketplace</div>{deliveryAction[details.status] && <PortalAction kind="primary" onClick={() => updateStatus(details)}>{deliveryAction[details.status]}</PortalAction>}</div>}
        {orders.length ? <div className="portal-order-list">{orders.map((order) => <article className="portal-order-card" key={order.id}><div className="portal-row-between"><strong>{order.id}</strong><span>Pickup {order.time}</span></div><StatusPill value={order.status} /><div className="portal-detail-grid"><div><small>Pickup</small><strong>{order.partner}</strong></div><div><small>Drop-off</small><strong>{order.customer}</strong></div></div><div className="portal-inline-actions"><PortalAction onClick={() => setDetails(order)}>View details</PortalAction>{deliveryAction[order.status] && <PortalAction kind="primary" onClick={() => updateStatus(order)}>{deliveryAction[order.status]}</PortalAction>}</div></article>)}</div> : <PortalEmpty title="No assigned orders match this filter" text="New delivery assignments will appear here." />}
      </PortalPanel></>
  }

  if (page === 'completed') {
    const completed = data.deliveryHistory.filter((order) => order.status === 'Delivered' && `${order.id} ${order.customer} ${order.partner}`.toLowerCase().includes(normalizedQuery))
    return <><PortalHeader title="Completed deliveries" description="Review completed handoffs and recorded confirmations." action={<StatusPill value={data.deliveryProfile.available ? 'Available' : 'Unavailable'} />} /><PortalPanel title="Completed today"><p>Delivery confirmations recorded in this workspace.</p>{completed.length ? completed.map((order) => <div className="portal-list-row" key={order.id}><span><strong>{order.id} · {order.partner}</strong><small>{order.customer}</small></span><StatusPill value={order.status} /></div>) : <PortalEmpty title="No deliveries completed yet" text="Mark an assigned order as delivered to see it here." />}</PortalPanel></>
  }

  if (page === 'history') {
    const history = data.deliveryHistory.filter((order) => `${order.id} ${order.customer} ${order.partner} ${order.status}`.toLowerCase().includes(normalizedQuery))
    return <><PortalHeader title="Delivery history" description="Search and review previous delivery activity." /><PortalPanel><div className="portal-filter-row">{['All', 'Delivered', 'Cancelled'].map((value) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value}</button>)}<strong>{history.length} records</strong></div><div className="portal-data-table"><div className="portal-table-head"><span>Order</span><span>Pickup</span><span>Date</span><span>Status</span><span>Earnings & action</span></div>{history.filter((order) => filter === 'All' || order.status === filter).map((order) => <div className="portal-table-row" key={order.id}><strong>{order.id}</strong><span>{order.partner}</span><span>{order.customer}</span><StatusPill value={order.status} /><div><strong>৳{order.total.toFixed(2)}</strong><button className="portal-text-button" onClick={() => setDetails(order)}>Details →</button></div></div>)}</div>{details && <PortalPanel title={details.id}><p>{details.partner} · {details.customer}</p><StatusPill value={details.status} /></PortalPanel>}</PortalPanel></>
  }

  if (page === 'profile') return <><PortalHeader title="Profile & availability" description="Manage your contact details, vehicle, and work schedule." action={<StatusPill value={profile.available ? 'Available' : 'Unavailable'} />} />
    <PortalPanel title="Profile and schedule"><form className="portal-form-grid" onSubmit={(event) => { event.preventDefault(); setData((current) => ({ ...current, deliveryProfile: profile })); onNotice('Your delivery profile and schedule were saved.') }}>
      <label className="portal-field">Full name<input required value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></label>
      <label className="portal-field">Phone number<input required value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
      <label className="portal-field">Vehicle<select value={profile.vehicle} onChange={(event) => setProfile((current) => ({ ...current, vehicle: event.target.value as typeof current.vehicle }))}><option>Bicycle</option><option>Motorbike</option><option>Car</option></select></label>
      <label className="portal-field">Service area<input required value={profile.area} onChange={(event) => setProfile((current) => ({ ...current, area: event.target.value }))} /></label>
      <label className="portal-field">Available from<input type="time" value={profile.from} onChange={(event) => setProfile((current) => ({ ...current, from: event.target.value }))} /></label>
      <label className="portal-field">Available until<input type="time" value={profile.until} onChange={(event) => setProfile((current) => ({ ...current, until: event.target.value }))} /></label>
      <fieldset className="portal-field full"><legend>Working days</legend><div className="portal-weekdays">{weekdays.map((day, index) => <label key={day}><input type="checkbox" checked={profile.days.includes(index)} onChange={(event) => setProfile((current) => ({ ...current, days: event.target.checked ? [...current.days, index].sort() : current.days.filter((value) => value !== index) }))} />{day}</label>)}</div></fieldset>
      <label className="portal-toggle full"><input type="checkbox" checked={profile.available} onChange={(event) => setProfile((current) => ({ ...current, available: event.target.checked }))} />Accept new assignments</label>
      <div className="portal-form-actions full"><PortalAction type="button" onClick={() => setProfile(data.deliveryProfile)}>Reset schedule</PortalAction><PortalAction kind="primary" type="submit">Save changes</PortalAction></div>
    </form></PortalPanel>
  </>

  const deliveredToday = data.deliveryHistory.filter((order) => order.status === 'Delivered').length
  const nextPickup = data.deliveryOrders.find((order) => order.status !== 'Out for delivery')
  return <><PortalHeader eyebrow="Delivery partner portal" title={`Ready to deliver, ${data.deliveryProfile.name.split(' ')[0]}?`} description="Your route, next pickup, and delivery priorities for today." action={<PortalAction kind={data.deliveryProfile.available ? 'secondary' : 'primary'} onClick={() => { const available = !data.deliveryProfile.available; setData((current) => ({ ...current, deliveryProfile: { ...current.deliveryProfile, available } })); onNotice(available ? 'You are accepting new assignments.' : 'New assignments are paused.') }}>{data.deliveryProfile.available ? 'Set unavailable' : 'Set available'}</PortalAction>} />
    <PortalStats items={[{ label: 'Assigned today', value: data.deliveryOrders.length + deliveredToday, detail: `${deliveredToday} completed · Open` }, { label: 'Next pickup', value: nextPickup?.time ?? 'None', detail: `${nextPickup?.partner ?? 'No pending pickup'} · Open` }, { label: 'Distance today', value: '8.4 km', detail: 'On schedule · Open' }, { label: 'Completed', value: data.deliveryHistory.filter((order) => order.status === 'Delivered').length + 128, detail: 'This month · Open' }]} />
    <div className="portal-dashboard-grid"><PortalPanel title="Next pickup"><p>Route priority follows the promised handoff time.</p>{nextPickup ? <div className="portal-list-row"><span><strong>{nextPickup.id} · {nextPickup.partner}</strong><small>Pickup {nextPickup.time} · Deliver to {nextPickup.customer}</small></span><PortalAction kind="primary" onClick={() => updateStatus(nextPickup)}>{deliveryAction[nextPickup.status] ?? 'Open order'}</PortalAction></div> : <p>No pending pickups.</p>}</PortalPanel><PortalPanel title="Today's actions"><div className="portal-list-row"><span><strong>{data.deliveryOrders.length} assigned deliveries</strong><small>Confirm completed handoffs</small></span></div><div className="portal-list-row"><span><strong>Availability schedule</strong><small>Update tomorrow's availability</small></span></div></PortalPanel></div>
  </>
}

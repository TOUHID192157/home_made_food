import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import type { GroceryItem } from './types'

type GroceryListPageProps = {
  items: GroceryItem[]
  setItems: Dispatch<SetStateAction<GroceryItem[]>>
  onAddItem: (name: string) => void
  onExplore: () => void
}

export function GroceryListPage({ items, setItems, onAddItem, onExplore }: GroceryListPageProps) {
  const [newItem, setNewItem] = useState('')
  const remainingItems = items.filter((item) => !item.checked)
  const checkedItems = items.filter((item) => item.checked)
  const progress = items.length ? Math.round((checkedItems.length / items.length) * 100) : 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newItem.trim()) return
    onAddItem(newItem)
    setNewItem('')
  }

  function changeQuantity(id: string, difference: number) {
    setItems((currentItems) => currentItems
      .map((item) => item.id === id ? { ...item, quantity: item.quantity + difference } : item)
      .filter((item) => item.quantity > 0))
  }

  function toggleItem(id: string) {
    setItems((currentItems) => currentItems.map((item) => item.id === id ? { ...item, checked: !item.checked } : item))
  }

  function removeItem(id: string) {
    setItems((currentItems) => currentItems.filter((item) => item.id !== id))
  }

  return (
    <main className="grocery-page">
      <div className="grocery-intro"><div><span className="eyebrow">Your kitchen, your way</span><h1>Grocery list</h1><p>Keep the little things you need in one happy place.</p></div><div className="list-summary"><span className="summary-icon" aria-hidden="true">✓</span><div><strong>{remainingItems.length} to pick up</strong><small>{checkedItems.length} picked up</small></div></div></div>

      <div className="grocery-layout">
        <section className="list-panel" aria-label="Your grocery items">
          <form className="add-item-form" onSubmit={handleSubmit}>
            <label className="visually-hidden" htmlFor="new-grocery-item">Add an item to your list</label>
            <span aria-hidden="true">＋</span><input id="new-grocery-item" value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Add something to your list..." />
            <button className="button button-primary" type="submit" disabled={!newItem.trim()}>Add item</button>
          </form>

          {items.length === 0 ? (
            <div className="empty-list"><span className="basket-illustration" aria-hidden="true">🧺</span><h2>Your list is ready when you are</h2><p>Add a grocery above, or explore a meal to add its ingredients here.</p><button className="text-button" onClick={onExplore}>Explore meals <span aria-hidden="true">→</span></button></div>
          ) : (
            <>
              <div className="list-section-heading"><h2>To pick up</h2><span>{remainingItems.length}</span></div>
              {remainingItems.length ? <ul className="grocery-items">{remainingItems.map((item) => <li className="grocery-item" key={item.id}>
                <button className="check-button" aria-label={`Mark ${item.name} as picked up`} onClick={() => toggleItem(item.id)} />
                <div className="grocery-item-name"><strong>{item.name}</strong><small>{item.quantity} {item.unit}</small></div>
                <div className="quantity-control"><button aria-label={`Decrease ${item.name} quantity`} onClick={() => changeQuantity(item.id, -1)}>−</button><span>{item.quantity}</span><button aria-label={`Increase ${item.name} quantity`} onClick={() => changeQuantity(item.id, 1)}>＋</button></div>
                <button className="remove-button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}>×</button>
              </li>)}</ul> : <p className="all-done">Everything is picked up. Nice work!</p>}

              {checkedItems.length > 0 && <>
                <div className="list-section-heading checked-heading"><h2>Picked up</h2><span>{checkedItems.length}</span></div>
                <ul className="grocery-items checked-items">{checkedItems.map((item) => <li className="grocery-item" key={item.id}>
                  <button className="check-button checked" aria-label={`Uncheck ${item.name}`} onClick={() => toggleItem(item.id)}>✓</button>
                  <div className="grocery-item-name"><strong>{item.name}</strong><small>{item.quantity} {item.unit}</small></div>
                  <button className="remove-button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}>×</button>
                </li>)}</ul>
                <button className="clear-button" onClick={() => setItems((currentItems) => currentItems.filter((item) => !item.checked))}>Clear picked up items</button>
              </>}
            </>
          )}
        </section>

        <aside className="list-aside">
          <section className="progress-card"><span className="eyebrow">Little by little</span><h2>Your progress</h2><p>{items.length ? `You've picked up ${checkedItems.length} of ${items.length} things.` : 'Your list is empty for now.'}</p><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="progress-label"><span>{progress}% complete</span><span>{remainingItems.length} left</span></div></section>
          <section className="tip-card"><span className="tip-icon" aria-hidden="true">✳</span><h2>A gentle reminder</h2><p>Adding ingredients from a meal keeps your shopping list in step with what you want to cook.</p><button className="text-button" onClick={onExplore}>Find a meal <span aria-hidden="true">→</span></button></section>
        </aside>
      </div>
    </main>
  )
}

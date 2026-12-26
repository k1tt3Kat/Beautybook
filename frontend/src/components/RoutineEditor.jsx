import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  UNIT_LABELS,
  buildComposition,
  hasVolume,
  isCompositionChanged,
  moveItem,
  toDraft,
} from '../utils/routineModel'

export default function RoutineEditor({
  routine, label, products, busy, executedToday, hasHistory, onSave, onExecute, onDelete,
}) {
  const [draft, setDraft] = useState(() => toDraft(routine))
  const [selectedId, setSelectedId] = useState('')
  const [error, setError] = useState('')

  const byId = new Map(products.map(item => [item.id, item]))
  const available = products.filter(item =>
    hasVolume(item) && !draft.some(entry => entry.itemId === item.id)
  )
  const dirty = isCompositionChanged(draft, routine)

  function addItem() {
    const product = available.find(item => item.id === Number(selectedId))
    if (!product) return
    setDraft(previous => [...previous, { itemId: product.id, usageAmount: '1' }])
    setSelectedId('')
    setError('')
  }

  function changeAmount(itemId, usageAmount) {
    setDraft(previous => previous.map(entry =>
      entry.itemId === itemId ? { ...entry, usageAmount } : entry
    ))
    setError('')
  }

  async function saveComposition(event) {
    event.preventDefault()
    setError('')
    let payload
    try {
      payload = buildComposition(draft, products)
    } catch (err) {
      setError(err.message)
      return
    }
    const saved = await onSave(routine.id, payload)
    if (saved) setDraft(toDraft(saved))
  }

  return (
    <section className="routine-panel">
      <div className="routine-panel-heading">
        <h2>{label}</h2>
        <span className="routine-count">{draft.length}</span>
      </div>

      {executedToday && <p className="routine-success">Сегодня уже выполнено (UTC).</p>}
      {error && <p className="routine-error" role="alert">{error}</p>}

      <form className="routine-form" onSubmit={saveComposition}>
        {draft.length === 0 && <p>Пока нет средств. Добавь их из коллекции.</p>}

        <ol className="routine-steps">
          {draft.map((entry, index) => {
            const item = byId.get(entry.itemId)
            const unit = UNIT_LABELS[item?.volumeUnit] || ''
            return (
              <li key={entry.itemId} className="routine-step">
                <span className="routine-position">{index + 1}</span>
                <div className="routine-product">
                  <strong>{item?.name || 'Недоступное средство'}</strong>
                  {item?.brand && <span>{item.brand}</span>}
                  <span>{hasVolume(item) ? `Остаток: ${item.remainingVolume} ${unit}` : 'Объём не указан'}</span>
                  {item?.expiryStatus === 'expired' && <span className="routine-warning">Просрочено</span>}
                  <label>
                    Расход за применение{unit && `, ${unit}`}
                    <input
                      type="text"
                      inputMode="decimal"
                      value={entry.usageAmount}
                      onChange={event => changeAmount(entry.itemId, event.target.value)}
                      disabled={busy}
                      required
                    />
                  </label>
                </div>
                <div className="routine-step-actions">
                  <button type="button" aria-label="Переместить выше"
                    disabled={busy || index === 0}
                    onClick={() => setDraft(previous => moveItem(previous, index, -1))}>↑</button>
                  <button type="button" aria-label="Переместить ниже"
                    disabled={busy || index === draft.length - 1}
                    onClick={() => setDraft(previous => moveItem(previous, index, 1))}>↓</button>
                  <button type="button" aria-label="Убрать из рутины"
                    disabled={busy}
                    onClick={() => setDraft(previous => previous.filter(x => x.itemId !== entry.itemId))}>×</button>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="routine-add">
          <label>
            Средство из коллекции
            <select value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={busy || available.length === 0}>
              <option value="">Выбери средство</option>
              {available.map(item => (
                <option key={item.id} value={item.id}>{item.name}{item.brand ? ` — ${item.brand}` : ''}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={busy || !available.some(item => item.id === Number(selectedId))}
            onClick={addItem}>+ Добавить</button>
        </div>

        {products.some(item => !hasVolume(item)) && (
          <p>Средства без указанного объёма нужно настроить в <Link to="/">коллекции</Link>.</p>
        )}

        {dirty && <p>Есть несохранённые изменения.</p>}
        <div className="routine-actions">
          <button type="submit" className="routine-primary" disabled={busy || !dirty}>Сохранить состав</button>
          <button type="button" disabled={busy || !dirty}
            onClick={() => { setDraft(toDraft(routine)); setSelectedId(''); setError('') }}>Отмена</button>
        </div>
      </form>

      <button type="button" className="routine-primary routine-execute"
        disabled={busy || dirty || routine.items.length === 0 || executedToday}
        onClick={() => onExecute(routine.id)}>Выполнить рутину</button>
      {dirty && <p>Перед выполнением сохрани состав.</p>}
      {!hasHistory && (
        <button type="button" className="routine-delete" disabled={busy}
          onClick={() => {
            if (window.confirm('Удалить рутину? Средства останутся в коллекции.')) onDelete(routine.id)
          }}>Удалить рутину</button>
      )}
    </section>
  )
}

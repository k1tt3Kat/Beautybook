import { useState } from 'react'
import { ROUTINE_TYPES, UNIT_LABELS } from '../utils/routineModel'

const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit',
})

export default function UsageHistory({ history }) {
  const [selectedItem, setSelectedItem] = useState('')
  const products = new Map(history.flatMap(entry =>
    entry.items.map(item => [item.itemId, item.name])
  ))

  const entries = history
    .map(entry => ({
      ...entry,
      items: entry.items.filter(item => !selectedItem || String(item.itemId) === selectedItem),
    }))
    .filter(entry => entry.items.length > 0)

  return (
    <section className="routine-history">
      <div className="routine-history-heading">
        <h2>История использования</h2>
        <label>
          Средство
          <select value={selectedItem} onChange={event => setSelectedItem(event.target.value)}>
            <option value="">Все средства</option>
            {[...products].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </div>
      {entries.length === 0 ? <p>Записей пока нет.</p> : (
        <div className="routine-history-list">
          {entries.map(entry => (
            <article key={entry.id} className="routine-history-entry">
              <strong>{ROUTINE_TYPES.find(type => type.type === entry.routineType)?.label || entry.routineType}</strong>
              <time dateTime={entry.executedAt}>
                {entry.executionDate.split('-').reverse().join('.')} · {timeFormat.format(new Date(entry.executedAt))} UTC
              </time>
              <ul>
                {entry.items.map(item => (
                  <li key={item.itemId}>
                    <span>{item.name}</span>
                    <strong>{item.usedAmount} {UNIT_LABELS[item.volumeUnit] || item.volumeUnit}</strong>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

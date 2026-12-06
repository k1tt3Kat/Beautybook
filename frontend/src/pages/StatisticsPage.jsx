import { getCollectionStatistics } from './collectionStatistics.js'
import { useState, useEffect } from 'react'
import { apiRequest } from '../api/client'
import './StatisticsPage.css'

const categoryIcons = {
  1: '01-skincare.png',
  2: '02-face-makeup.png',
  3: '03-eyes-brows.png',
  4: '04-lips.png',
  5: '05-body-care.png',
  6: '06-hair-care.png',
  7: '07-spf.png',
  8: '08-fragrance.png',
}

const percentFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
})

export default function StatisticsPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadItems() {
      try {
        const data = await apiRequest('/items')
        setItems(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadItems()
  }, [])

  if (loading) return <p>Загрузка статистики...</p>
  if (error) return <p role="alert">{error}</p>
  const {
    total,
    active,
    expiringSoon,
    expired,
    expiredPercent,
    unknownExpiration,
    categoryCounts,
    monthCounts,
  } = getCollectionStatistics(items)

  const activePercent = total === 0 ? 0 : Math.round((active / total) * 100)
  const maxCategoryCount = Math.max(1, ...categoryCounts.map(({ count }) => count))
  const maxMonthCount = Math.max(1, ...monthCounts.map(({ count }) => count))

  return (
    <main className="statistics-page">
      <header className="statistics-header">
        <p>Обзор коллекции</p>
        <h1>Стати<span>стика</span></h1>
      </header>

      {total === 0 && (
        <p className="statistics-empty">В коллекции пока нет средств.</p>
      )}

      <dl className="statistics-totals">
        <div>
          <dt>Всего средств</dt>
          <dd>{total}</dd>
        </div>
        <div>
          <dt>Просрочено</dt>
          <dd>{expired}</dd>
        </div>
        <div>
          <dt>Истекают за 30 дней</dt>
          <dd>{expiringSoon}</dd>
        </div>
      </dl>

      <section className="statistics-status">
        <h2>Состояние полки</h2>
        <p>{activePercent}% в порядке</p>

        <div className="statistics-bar" aria-hidden="true">
          <span className="statistics-bar-active" style={{ flexGrow: active }} />
          <span className="statistics-bar-soon" style={{ flexGrow: expiringSoon }} />
          <span className="statistics-bar-expired" style={{ flexGrow: expired }} />
          <span style={{ flexGrow: unknownExpiration }} />
        </div>

        <ul className="statistics-legend">
          <li>Действуют: {active}</li>
          <li>Скоро истекают: {expiringSoon}</li>
          <li>Просрочены: {expired}</li>
          {unknownExpiration > 0 && <li>Срок неизвестен: {unknownExpiration}</li>}
        </ul>

        <p>Доля просроченных средств: {percentFormat.format(expiredPercent)}%</p>
      </section>

      <div className="statistics-details">
        <section>
          <h2>По категориям</h2>
          <ul className="statistics-categories">
            {categoryCounts.map(({ id, name, count }) => (
              <li key={id}>
                <span className="statistics-category-label">
                  <img
                    src={`${import.meta.env.BASE_URL}${categoryIcons[id]}`}
                    alt=""
                    width="52"
                    height="52"
                  />
                  {name}
                </span>
                <meter min={0} max={maxCategoryCount} value={count} aria-label={name} />
                <strong>{count}</strong>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Ближайший год</h2>
          <p>Сколько средств истекает каждый месяц</p>
          <ul className="statistics-months">
            {monthCounts.map(({ key, label, count }) => (
              <li key={key}>
                <span>{label}</span>
                <meter min={0} max={maxMonthCount} value={count} aria-label={label} />
                <strong>{count}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

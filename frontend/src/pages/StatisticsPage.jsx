import RoutineStatistics from './RoutineStatistics.jsx'
import { getCollectionStatistics } from './collectionStatistics.js'
import { useState, useEffect } from 'react'
import { apiRequest } from '../api/client'

import statisticCover from '../assets/photos/statistic-cover.jpeg'

import pinkStar from '../assets/decorations/pink-star.png'
import silverStar from '../assets/decorations/silver-star.png'
import goldSparkle from '../assets/decorations/gold-sparkle.png'
import greenSparkle from '../assets/decorations/green-sparkle.png'
import pinkHeart from '../assets/decorations/pink-heart.png'

import './StatisticsPage.css'

const categoryIcons = {
  'Уход за лицом': '01-skincare.png',
  'Макияж для лица': '02-face-makeup.png',
  'Глаза и брови': '03-eyes-brows.png',
  'Губы': '04-lips.png',
  'Уход за телом': '05-body-care.png',
  'Уход за волосами': '06-hair-care.png',
  'Солнцезащита': '07-spf.png',
  'Ароматы': '08-fragrance.png',
}

const percentFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
})

export default function StatisticsPage() {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadItems() {
      try {
        const [data, categoryData] = await Promise.all([
          apiRequest('/items'),
          apiRequest('/categories'),
        ])
        setCategories(categoryData)
        setItems(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadItems()
  }, [])

  const {
    total,
    active,
    expiringSoon,
    expired,
    expiredPercent,
    unknownExpiration,
    categoryCounts,
    monthCounts,
  } = getCollectionStatistics(items, new Date(), categories)

  const activePercent =
    total === 0 ? 0 : Math.round((active / total) * 100)

  const maxCategoryCount = Math.max(
    1,
    ...categoryCounts.map(({ count }) => count)
  )

  const maxMonthCount = Math.max(
    1,
    ...monthCounts.map(({ count }) => count)
  )

  return (
    <main className="statistics-page">

      {/* Заголовок страницы */}

      <header className="statistics-header">
        <p className="statistics-eyebrow">
          Обзор коллекции
        </p>

        <div className="statistics-heading">
          <h1>
            Стати<span>стика</span>
          </h1>

          <img
            src={pinkStar}
            className="statistics-gem statistics-gem--pink-star"
            alt=""
          />

          <img
            src={silverStar}
            className="statistics-gem statistics-gem--silver-star"
            alt=""
          />

          <img
            src={goldSparkle}
            className="statistics-gem statistics-gem--gold"
            alt=""
          />
        </div>
      </header>

      {loading && (
        <p className="statistics-message" role="status">
          Загрузка статистики...
        </p>
      )}

      {error && (
        <p className="statistics-message" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          {total === 0 && (
            <p className="statistics-empty">
              В коллекции пока нет средств.
            </p>
          )}

          {/* Фотография и основные показатели */}

          <section className="statistics-hero" aria-label="Обзор коллекции">

            <div className="statistics-cover">
              <img
                src={statisticCover}
                className="statistics-cover-photo"
                alt=""
              />

              <img
                src={greenSparkle}
                className="statistics-gem statistics-gem--green"
                alt=""
              />

              <img
                src={pinkHeart}
                className="statistics-gem statistics-gem--heart"
                alt=""
              />
            </div>

            <dl className="statistics-totals">

              <div className="statistics-total-row">
                <dt>
                  Всего средств
                  <span>В вашей коллекции</span>
                </dt>

                <dd className="statistics-number--total">
                  {total}
                </dd>
              </div>

              <div className="statistics-total-row">
                <dt>
                  Просрочено
                  <span>Пора заменить</span>
                </dt>

                <dd className="statistics-number--expired">
                  {expired}
                </dd>
              </div>

              <div className="statistics-total-row">
                <dt>
                  Истекают за 30 дней
                  <span>Использовать в первую очередь</span>
                </dt>

                <dd className="statistics-number--soon">
                  {expiringSoon}
                </dd>
              </div>

            </dl>
          </section>

          {/* Состояние полки */}

          <section className="statistics-status">

            <div className="statistics-section-heading">
              <h2>Состояние полки</h2>

              <p className="statistics-active-percent">
                <strong>{activePercent}%</strong> в порядке
              </p>
            </div>

            <div className="statistics-bar" aria-hidden="true">
              <span
                className="statistics-bar-active"
                style={{ flexGrow: active }}
              />

              <span
                className="statistics-bar-soon"
                style={{ flexGrow: expiringSoon }}
              />

              <span
                className="statistics-bar-expired"
                style={{ flexGrow: expired }}
              />

              <span
                className="statistics-bar-unknown"
                style={{ flexGrow: unknownExpiration }}
              />
            </div>

            <ul className="statistics-legend">
              <li>
                <span className="statistics-legend-dot statistics-legend-dot--active" />
                Действуют: <strong>{active}</strong>
              </li>

              <li>
                <span className="statistics-legend-dot statistics-legend-dot--soon" />
                Скоро истекают: <strong>{expiringSoon}</strong>
              </li>

              <li>
                <span className="statistics-legend-dot statistics-legend-dot--expired" />
                Просрочены: <strong>{expired}</strong>
              </li>

              {unknownExpiration > 0 && (
                <li>
                  <span className="statistics-legend-dot statistics-legend-dot--unknown" />
                  Срок неизвестен: <strong>{unknownExpiration}</strong>
                </li>
              )}
            </ul>

            <p className="statistics-expired-percent">
              Доля просроченных средств:
              {' '}
              <strong>
                {percentFormat.format(expiredPercent)}%
              </strong>
            </p>

          </section>

          <div className="statistics-details">

            {/* Распределение по категориям */}

            <section className="statistics-category-section">

              <div className="statistics-section-heading">
                <h2>По категориям</h2>
              </div>

              <ul className="statistics-categories">
                {categoryCounts.map(({ id, name, count }) => (
                  <li key={id}>

                    <div className="statistics-category-image">
                      {categoryIcons[name] && (
                        <img
                          src={`${import.meta.env.BASE_URL}${categoryIcons[name]}`}
                          alt=""
                        />
                      )}
                    </div>

                    <div className="statistics-category-info">
                      <span className="statistics-category-name">
                        {name}
                      </span>

                      <div
                        className="statistics-category-track"
                        aria-hidden="true"
                      >
                        <span
                          className="statistics-category-fill"
                          style={{
                            width: `${(count / maxCategoryCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    <strong className="statistics-category-count">
                      {count}
                    </strong>

                  </li>
                ))}
              </ul>
            </section>

            {/* Прогноз на ближайшие 12 месяцев */}

            <section className="statistics-forecast">

              <div className="statistics-section-heading">
                <h2>Ближайший год</h2>
              </div>

              <p className="statistics-forecast-description">
                Сколько средств истекает каждый месяц
              </p>

              <ul className="statistics-months">
                {monthCounts.map(({ key, label, count }, index) => (
                  <li
                    key={key}
                    className={
                      index === 0
                        ? 'statistics-month statistics-month--current'
                        : 'statistics-month'
                    }
                  >
                    <div className="statistics-month-column">

                      <div
                        className="statistics-month-value"
                        style={{
                          height: `${(count / maxMonthCount) * 100}%`,
                        }}
                      >
                        <strong>{count}</strong>

                        <span
                          className="statistics-month-fill"
                          aria-hidden="true"
                        />
                      </div>

                    </div>

                    <span className="statistics-month-label">
                      {label}
                    </span>
                  </li>
                ))}
              </ul>

            </section>
          </div>
        </>
      )}
      <RoutineStatistics />
    </main>
  )
}

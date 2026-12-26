import { useEffect, useState } from 'react'
import { apiRequest } from '../api/client'

const routineLabels = { morning: 'Утренний уход', evening: 'Вечерний уход' }
const unitLabels = { ml: 'мл', g: 'г', pcs: 'шт.' }
const quantityFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 })
const rateFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 6 })
const percentFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' })

function formatVolume(value, unit, formatter = quantityFormat) {
  return value == null || !unit ? '—' : `${formatter.format(value)} ${unitLabels[unit]}`
}

export default function RoutineStatistics() {
  const [days, setDays] = useState('30')
  const [result, setResult] = useState(null)

  useEffect(() => {
    let current = true

    apiRequest(`/analytics/routines?days=${days}`)
      .then((data) => {
        if (current) setResult({ days, data })
      })
      .catch((error) => {
        if (current) setResult({ days, error: error.message })
      })

    return () => { current = false }
  }, [days])

  const selected = result?.days === days ? result : null
  const data = selected?.data

  return (
    <section className="statistics-routines" aria-labelledby="statistics-routine-heading">
      <div className="statistics-section-heading">
        <h2 id="statistics-routine-heading">Уход и расход</h2>
        <label>
          Период{' '}
          <select
            value={days}
            onChange={(event) => {
              setResult(null)
              setDays(event.target.value)
            }}
          >
            <option value="7">7 дней</option>
            <option value="30">30 дней</option>
            <option value="90">90 дней</option>
          </select>
        </label>
      </div>

      {!selected && <p role="status">Загружаем данные об уходе…</p>}
      {selected?.error && <p role="alert">{selected.error}</p>}

      {data && (
        <>
          <p>
            {dateFormat.format(new Date(data.dateFrom))} — {dateFormat.format(new Date(data.dateTo))} (UTC).
            {' '}Выполнено рутин <strong>{data.completedTotal}</strong>.
          </p>
          <dl className="statistics-routine-summary">
            {data.routines.map((routine) => (
              <div key={routine.routineType}>
                <dt>{routineLabels[routine.routineType]}</dt>
                <dd>
                  {routine.completedCount} из {routine.periodDays} дней
                  {' '}({percentFormat.format(routine.regularityPercent)}%)
                </dd>
              </div>
            ))}
          </dl>

          <h3>Расход и остатки</h3>
          {data.usage.length === 0 ? (
            <p>В коллекции пока нет средств.</p>
          ) : (
            <>
              <p>Прогноз строится по расходу за период, если средство использовали хотя бы в три разных дня.</p>
              <div className="statistics-usage-scroll">
                <table className="statistics-usage-table">
                  <thead>
                    <tr>
                      <th scope="col">Средство</th>
                      <th scope="col">Расход</th>
                      <th scope="col">В среднем за день</th>
                      <th scope="col">Текущий остаток</th>
                      <th scope="col">На сколько дней хватит</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.usage.map((item) => (
                      <tr key={`${item.itemId}-${item.volumeUnit}`}>
                        <th scope="row">{item.itemName}</th>
                        <td>{formatVolume(item.usedAmount, item.volumeUnit)}</td>
                        <td>{formatVolume(item.dailyUsage, item.volumeUnit, rateFormat)}</td>
                        <td>{formatVolume(item.remainingVolume, item.volumeUnit)}</td>
                        <td>{item.remainingDays == null ? '—' : percentFormat.format(item.remainingDays)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}

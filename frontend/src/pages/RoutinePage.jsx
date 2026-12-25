import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../api/client'
import RoutineEditor from '../components/RoutineEditor'
import UsageHistory from '../components/UsageHistory'
import { ROUTINE_TYPES } from '../utils/routineModel'
import '../styles/routine.css'

export default function RoutinePage() {
  const [routines, setRoutines] = useState([])
  const [products, setProducts] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const actionLock = useRef(false)

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    async function load() {
      try {
        const [routineData, productData, historyData] = await Promise.all([
          apiRequest('/routines', { signal: controller.signal }),
          apiRequest('/items', { signal: controller.signal }),
          apiRequest('/usage-history', { signal: controller.signal }),
        ])
        if (!active) return
        setRoutines(routineData)
        setProducts(productData)
        setHistory(historyData)
        setLoaded(true)
        setError('')
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
      controller.abort()
    }
  }, [reload])

  async function perform(action, message) {
    if (actionLock.current) return null
    actionLock.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await action()
      setNotice(message)
      return result
    } catch (err) {
      setError(err.message || 'Не удалось выполнить операцию.')
      return null
    } finally {
      actionLock.current = false
      setBusy(false)
    }
  }

  function createRoutine(routineType) {
    return perform(async () => {
      const routine = await apiRequest('/routines', {
        method: 'POST',
        body: JSON.stringify({ routineType }),
      })
      setRoutines(previous => [...previous.filter(item => item.id !== routine.id), routine])
      return routine
    }, 'Рутина создана.')
  }

  function saveRoutine(id, payload) {
    return perform(async () => {
      const routine = await apiRequest(`/routines/${id}/items`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setRoutines(previous => previous.map(item => item.id === id ? routine : item))
      return routine
    }, 'Состав сохранён.')
  }

  function deleteRoutine(id) {
    return perform(async () => {
      await apiRequest(`/routines/${id}`, { method: 'DELETE' })
      setRoutines(previous => previous.filter(item => item.id !== id))
      return true
    }, 'Рутина удалена.')
  }

  function executeRoutine(id) {
    return perform(async () => {
      const execution = await apiRequest(`/routines/${id}/execute`, { method: 'POST' })
      // История и остатки берутся с сервера, расход на frontend не списывается.
      setHistory(previous => [execution, ...previous.filter(item => item.id !== execution.id)])
      try {
        const [productData, historyData] = await Promise.all([
          apiRequest('/items'),
          apiRequest('/usage-history'),
        ])
        setProducts(productData)
        setHistory(historyData)
      } catch (err) {
        setError(`Рутина выполнена, но не удалось обновить остатки или историю: ${err.message}`)
      }
      return execution
    }, 'Рутина выполнена.')
  }

  function refresh() {
    if (actionLock.current) return
    setLoading(true)
    setLoaded(false)
    setError('')
    setNotice('')
    setReload(previous => previous + 1)
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <main className="routine-page">
      <h1>МОЯ РУТИНА</h1>
      {loading && <p role="status">Загрузка рутин...</p>}
      {notice && <p className="routine-success" role="status">{notice}</p>}
      {error && (
        <div className="routine-error" role="alert">
          <p>{error}</p>
          <button type="button" disabled={busy || loading}
            onClick={() => {
              if (window.confirm('Обновить данные? Несохранённые изменения будут потеряны.')) refresh()
            }}>Обновить данные</button>
        </div>
      )}

      {!loading && loaded && (
        <>
          <div className="routine-grid">
            {ROUTINE_TYPES.map(({ type, label }) => {
              const routine = routines.find(item => item.routineType === type)
              return routine ? (
                <RoutineEditor
                  key={routine.id}
                  routine={routine}
                  label={label}
                  products={products}
                  busy={busy}
                  hasHistory={history.some(entry => entry.routineId === routine.id)}
                  executedToday={history.some(entry => entry.routineId === routine.id && entry.executionDate === today)}
                  onSave={saveRoutine}
                  onExecute={executeRoutine}
                  onDelete={deleteRoutine}
                />
              ) : (
                <section key={type} className="routine-panel">
                  <h2>{label}</h2>
                  <p>Создай рутину и добавь средства из коллекции.</p>
                  <button type="button" className="routine-primary" disabled={busy}
                    onClick={() => createRoutine(type)}>+ Создать рутину</button>
                </section>
              )
            })}
          </div>
          <UsageHistory history={history} />
        </>
      )}
    </main>
  )
}

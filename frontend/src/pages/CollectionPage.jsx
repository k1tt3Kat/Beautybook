import { useState, useEffect } from 'react'
import { apiRequest } from '../api/client'
import { CosmeticCollectionSectionV2 } from '../components/CosmeticCollectionSectionV2'
import '../styles/beautybook-cards.css'
import { getCollectionStatistics } from './collectionStatistics'

import '../styles/collection.css'

import pinkBow from '../assets/decorations/pink-bow.png'
import silverStar from '../assets/decorations/silver-star.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import blueStar from '../assets/decorations/blue-star.png'
import goldSparkle from '../assets/decorations/gold-sparkle.png'

function CollectionPage() {
      const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadCollection() {
      try {
        const itemsData = await apiRequest('/items')
        const categoriesData = await apiRequest('/categories')

        setItems(itemsData)
        setCategories(categoriesData)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    loadCollection()
  }, [])

  async function handleCreateItem(payload) {
    const newItem = await apiRequest('/items', {
      method: 'POST',
      body: JSON.stringify(payload)
    })

    setItems(previous => [newItem, ...previous])
  }
    async function handleDeleteItem(id) {
    const confirmed = window.confirm(
      'Вы уверены, что хотите удалить средство?'
    )
    if (!confirmed) return

    try {
      await apiRequest(`/items/${id}`, {
        method: 'DELETE'
      })

      setItems(previous =>
        previous.filter(item => item.id !== id)
      )
    } catch (err) {
      window.alert(err.message)
    }
  }

    async function handleEditItem(id, payload) {
    const updatedItem = await apiRequest(`/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    })

    setItems(previous =>
      previous.map(item =>
        item.id === id ? updatedItem : item
      )
    )
  }
  const statistics = getCollectionStatistics(items)
  return (
    <main className="collection-page">
      <section className="collection-hero">
        <div className="collection-heading">
          <h1>МОЯ КОЛЛЕКЦИЯ</h1>

          <img
            src={pinkBow}
            className="collection-gem collection-bow"
            alt=""
          />

          <img
            src={silverStar}
            className="collection-gem collection-silver"
            alt=""
          />

          <img
            src={pinkHeart}
            className="collection-gem collection-heart"
            alt=""
          />
        </div>

        <div className="collection-total">
          <span className="total-number">{statistics.total}</span>
          <span className="total-label">средств в коллекции</span>

          <img
            src={blueStar}
            className="collection-gem collection-blue"
            alt=""
          />

          <img
            src={goldSparkle}
            className="collection-gem collection-gold"
            alt=""
          />
        </div>
      </section>

      <section className="collection-summary">
  <div className="summary-item">
    <span className="summary-number summary-number--valid">
      {statistics.active}
    </span>
    <span>В норме</span>
  </div>

  <div className="summary-item">
    <span className="summary-number summary-number--soon">
      {statistics.expiringSoon}
    </span>
    <span>Скоро истекает срок</span>
  </div>

  <div className="summary-item">
    <span className="summary-number summary-number--expired">
      {statistics.expired}
    </span>
    <span>Просрочено</span>
  </div>
</section>
            {loading && <p>Загрузка коллекции...</p>}

      {error && <p role="alert">{error}</p>}

      {!loading && !error && (
        <CosmeticCollectionSectionV2
          items={items}
          categories={categories}
          onCreateItem={handleCreateItem}
          onDeleteItem={handleDeleteItem}
          onEditItem={handleEditItem}
        />
      )}
    </main>
  )
}

export default CollectionPage

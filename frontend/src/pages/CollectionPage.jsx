
import '../styles/collection.css'

import pinkBow from '../assets/decorations/pink-bow.png'
import silverStar from '../assets/decorations/silver-star.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import blueStar from '../assets/decorations/blue-star.png'
import goldSparkle from '../assets/decorations/gold-sparkle.png'

function CollectionPage() {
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
          <span className="total-number">0</span>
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
          <span className="summary-number">0</span>
          <span>В норме</span>
        </div>

        <div className="summary-item">
          <span className="summary-number">0</span>
          <span>Скоро истекает срок</span>
        </div>

        <div className="summary-item">
          <span className="summary-number">0</span>
          <span>Просрочено</span>
        </div>
      </section>
    </main>
  )
}

export default CollectionPage

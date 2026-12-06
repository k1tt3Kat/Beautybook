import { Link } from 'react-router-dom'
import pinkStar from '../assets/decorations/pink-star.png'
import blueStar from '../assets/decorations/blue-star.png'
import pinkRound from '../assets/decorations/pink-round.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import silverStar from '../assets/decorations/silver-star.png'
import goldSparkle from '../assets/decorations/gold-sparkle.png'
import greenSparkle from '../assets/decorations/green-sparkle.png'
import '../styles/auth.css'

function AuthLayout({
  title,
  subtitle,
  image,
  imageKicker,
  imageTitle,
  imageAccent,
  imageDescription,
  variant = 'login',
  children
}) {
  return (
    <main className={`auth-page auth-${variant}`}>

      <section className="auth-content">

        <Link to="/" className="auth-logo">
          beautybook

          <span className="logo-decorations">
            <img src={pinkStar} className="gem-pink" alt="" />
            <img src={blueStar} className="gem-blue" alt="" />
            <img src={pinkRound} className="gem-round" alt="" />
          </span>
        </Link>

        <div className="auth-form-container">
          <p className="auth-kicker">{subtitle}</p>
          <h1 className="auth-title">{title}</h1>

          {children}
        </div>

        <footer className="auth-footer">
          © beautybook — коллекция косметики и сроки годности.
        </footer>

      </section>

      <section
        className="auth-image"
        style={{ backgroundImage: `url(${image})` }}
      >
        <span className="auth-image-kicker">
          {imageKicker}
        </span>

        <img
          src={silverStar}
          className="auth-gem auth-gem-silver"
          alt=""
        />

        <img
          src={variant === 'login' ? blueStar : greenSparkle}
          className="auth-gem auth-gem-top"
          alt=""
        />

        <img
          src={pinkRound}
          className="auth-gem auth-gem-round"
          alt=""
        />

        <img
          src={variant === 'login' ? pinkHeart : pinkStar}
          className="auth-gem auth-gem-main"
          alt=""
        />

        <img
          src={goldSparkle}
          className="auth-gem auth-gem-gold"
          alt=""
        />

        <div className="auth-image-text">
          <h2>
            {imageTitle}
            <span>{imageAccent}</span>
          </h2>

          <p>{imageDescription}</p>
        </div>

      </section>

    </main>
  )
}

export default AuthLayout
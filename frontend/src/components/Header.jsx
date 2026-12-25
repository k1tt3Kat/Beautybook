
import { Link, NavLink } from 'react-router-dom'
import '../styles/header.css'
import { useAuth } from '../hooks/useAuth'
import pinkStar from '../assets/decorations/pink-star.png'
import blueStar from '../assets/decorations/blue-star.png'
import pinkRound from '../assets/decorations/pink-round.png'

function Header() {

    const { user } = useAuth()

    const initial = user?.username
        ?.trim()
        .charAt(0)
        .toUpperCase() || '?'
    return (
        <header className="header">
            <Link to="/" className="header-logo">
                beautybook

                <span className="logo-decorations">
                    <img src={pinkStar} className="gem-pink" alt="" />
                    <img src={blueStar} className="gem-blue" alt="" />
                    <img src={pinkRound} className="gem-round" alt="" />
                </span>
            </Link>

            <nav className="header-nav">
                <NavLink to="/" end className="nav-link">
                    Коллекция
                </NavLink>
                <NavLink to="/routine" className="nav-link">
                    Моя рутина
                </NavLink>
                <NavLink to="/statistics" className="nav-link">
                    Статистика
                </NavLink>

                <NavLink to="/profile" className="nav-link">
                    Профиль
                </NavLink>
            </nav>

            <Link to="/profile" className="header-avatar">
                {initial}
            </Link>
        </header>
    )
}

export default Header

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { apiRequest } from '../api/client'
import { getCollectionStatistics } from './collectionStatistics'

import profileCover from '../assets/photos/login-cover.png'
import collectionCover from '../assets/decorations/collection-cover.png'

import silverStar from '../assets/decorations/silver-star.png'
import blueStar from '../assets/decorations/blue-star.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import pinkRound from '../assets/decorations/pink-round.png'
import goldSparkle from '../assets/decorations/gold-sparkle.png'

import '../styles/profile.css'

function ProfilePage() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    const [isLoggingOut, setIsLoggingOut] = useState(false)
    const [error, setError] = useState('')

    async function handleLogout() {
        setError('')
        setIsLoggingOut(true)

        try {
            await logout()
            navigate('/login', { replace: true })
        } catch (error) {
            setError(error.message)
        } finally {
            setIsLoggingOut(false)
        }
    }

        const [items, setItems] = useState([])
    const [loadingItems, setLoadingItems] = useState(true)
    const [itemsError, setItemsError] = useState('')

    useEffect(() => {
        async function loadItems() {
            try {
                const data = await apiRequest('/items')
                setItems(data)
            } catch (err) {
                setItemsError(err.message)
            } finally {
                setLoadingItems(false)
            }
        }

        loadItems()
    }, [])

    const collectionStatistics = getCollectionStatistics(items)

    const statistics = {
        total: collectionStatistics.total,
        expired: collectionStatistics.expired,
        categories: collectionStatistics.categoryCounts
            .filter(category => category.count > 0).length
    }

    const today = new Date().toISOString().slice(0, 10)

    const nearestItem = items
        .filter(item => item.expirationDate >= today)
        .sort((a, b) =>
            a.expirationDate.localeCompare(b.expirationDate)
        )[0]

    const nearestExpiry = nearestItem
        ? {
            name: nearestItem.name,
            date: nearestItem.expirationDate.split('-').reverse().join('.')
        }
        : null
    if (loadingItems) return <p>Загрузка профиля...</p>
    if (itemsError) return <p role="alert">{itemsError}</p>
    return (
        <main className="profile-page">

            <section
                className="profile-cover"
                style={{
                    backgroundImage: `url(${profileCover})`
                }}
            >
                <span className="profile-member">
                    BeautyBook · Member
                </span>

                <div className="profile-small-photo">
                    <img
                        src={collectionCover}
                        alt="Косметика"
                        className="profile-small-cover"
                    />

                    <img
                        src={blueStar}
                        className="profile-gem profile-gem-blue"
                        alt=""
                    />

                    <img
                        src={pinkRound}
                        className="profile-gem profile-gem-round"
                        alt=""
                    />
                </div>

                <img
                    src={silverStar}
                    className="profile-gem profile-gem-silver"
                    alt=""
                />

                <img
                    src={pinkHeart}
                    className="profile-gem profile-gem-heart"
                    alt=""
                />

                <img
                    src={goldSparkle}
                    className="profile-gem profile-gem-gold"
                    alt=""
                />

                <div className="profile-cover-title">
                    <span>BEAUTY</span>
                    <span>BOOK</span>
                </div>
            </section>

            <section className="profile-content">

                <div className="profile-user">
                    <p className="profile-kicker">
                        Профиль
                    </p>

                    <h1 className="profile-name">
                        {user.username}
                    </h1>

                    <p className="profile-email">
                        {user.email}
                    </p>
                </div>

                <div className="profile-statistics">

                    <div className="profile-stat">
                        <span className="profile-stat-number">
                            {statistics.total}
                        </span>

                        <span className="profile-stat-label">
                            в коллекции
                        </span>
                    </div>

                    <div className="profile-stat profile-stat-expired">
                        <span className="profile-stat-number">
                            {statistics.expired}
                        </span>

                        <span className="profile-stat-label">
                            просрочено
                        </span>
                    </div>

                    <div className="profile-stat">
                        <span className="profile-stat-number">
                            {statistics.categories}
                        </span>

                        <span className="profile-stat-label">
                            категорий
                        </span>
                    </div>

                </div>

                <div className="profile-expiry">
                    <h2>Ближайший срок</h2>

                    <p>
                        {nearestExpiry
                            ? `«${nearestExpiry.name}» — до ${nearestExpiry.date}`
                            : 'Пока нет средств с указанным сроком годности.'}
                    </p>
                </div>

                <div className="profile-actions">
                    <Link
                        to="/"
                        className="profile-button profile-button-primary"
                    >
                        К коллекции
                    </Link>

                    <button
                        type="button"
                        className="profile-button profile-button-secondary"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                    >
                        <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            aria-hidden="true"
                        >
                            <path d="M10 3H4V21H10" />
                            <path d="M8 12H21" />
                            <path d="M16 7L21 12L16 17" />
                        </svg>

                        {isLoggingOut ? 'Выходим...' : 'Выйти'}
                    </button>
                </div>

                {error && (
                    <p className="profile-error" role="alert">
                        {error}
                    </p>
                )}

            </section>

        </main>
    )
}

export default ProfilePage
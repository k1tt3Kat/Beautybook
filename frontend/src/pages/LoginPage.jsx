import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import PasswordInput from '../components/PasswordInput'
import loginCover from '../assets/photos/login-cover.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import pinkRound from '../assets/decorations/pink-round.png'

function LoginPage() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const { login } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    async function handleSubmit(event) {
        event.preventDefault()

        setError('')
        setIsSubmitting(true)

        try {
            await login({
                email: email.trim().toLowerCase(),
                password
            })

            navigate('/', { replace: true })
        } catch (error) {
            setError(error.message)
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <AuthLayout
            title="ВХОД"
            subtitle="С возвращением"
            image={loginCover}
            imageKicker="Digital Beauty Shelf"
            imageTitle="ЗНАЙ"
            imageAccent="СРОК"
            imageDescription="Каждая помада, сыворотка и аромат — под контролем."
            variant="login"
        >
            <form className="auth-form" onSubmit={handleSubmit}>

                <div className="auth-field">
                    <label htmlFor="email">
                        Электронная почта
                    </label>

                    <input
                        id="email"
                        name="email"
                        type="email"
                        placeholder="name@mail.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        required
                    />
                </div>

                <PasswordInput
                    id="password"
                    label="Пароль"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                />

                <button
                    type="submit"
                    className="auth-submit"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Выполняется вход...' : 'Войти'}
                    <span aria-hidden="true">→</span>

                    <img
                        src={pinkHeart}
                        className="button-gem-heart"
                        alt=""
                    />

                    <img
                        src={pinkRound}
                        className="button-gem-round"
                        alt=""
                    />
                </button>

                {error && (
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                {location.state?.registered && (
                    <p className="auth-success" role="status">
                        Аккаунт успешно создан! Теперь войдите.
                    </p>
                )}

            </form>

            <p className="auth-switch">
                Нет аккаунта?{' '}
                <Link to="/register">
                    Зарегистрироваться
                </Link>
            </p>
        </AuthLayout>
    )
}

export default LoginPage
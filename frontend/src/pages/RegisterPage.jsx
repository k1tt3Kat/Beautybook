import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import PasswordInput from '../components/PasswordInput'
import registerCover from '../assets/photos/register-cover.png'
import pinkHeart from '../assets/decorations/pink-heart.png'
import pinkRound from '../assets/decorations/pink-round.png'

function RegisterPage() {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const { register } = useAuth()
    const navigate = useNavigate()

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')

        const username = name.trim()
        const cleanEmail = email.trim().toLowerCase()

        if (!username || username.length > 100) {
            setError('Имя должно содержать от 1 до 100 символов.')
            return
        }

        if (
            cleanEmail.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            setError('Проверьте адрес электронной почты.')
            return
        }

        if (
            !password.trim() ||
            password.length < 8 ||
            password.length > 128
        ) {
            setError('Пароль должен содержать от 8 до 128 символов.')
            return
        }

        if (!/\d/.test(password)) {
            setError('Пароль должен содержать хотя бы одну цифру.')
            return
        }

        setIsSubmitting(true)

        try {
            await register({
                username,
                email: cleanEmail,
                password
            })

            navigate('/login', {
                replace: true,
                state: { registered: true }
            })
        } catch (error) {
            setError(error.message)
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <AuthLayout
            title="СОЗДАТЬ АККАУНТ"
            subtitle="Новый аккаунт"
            image={registerCover}
            imageKicker="New Member"
            imageTitle="ТВОЯ"
            imageAccent="ПОЛКА"
            imageDescription="Собери коллекцию и узнавай об истекающих средствах заранее."
            variant="register"
        >
            <form className="auth-form" onSubmit={handleSubmit}>

                <div className="auth-field">
                    <label htmlFor="name">
                        Имя пользователя
                    </label>

                    <input
                        id="name"
                        name="name"
                        type="text"
                        placeholder="Как к вам обращаться"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        autoComplete="name"
                        required
                    />
                </div>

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
                    placeholder="Минимум 8 символов и цифра"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                />

                {error && (
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    className="auth-submit"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Создаём аккаунт...' : 'Создать аккаунт'}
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

            </form>

            <p className="auth-switch">
                Уже есть аккаунт?{' '}
                <Link to="/login">
                    Войти
                </Link>
            </p>
        </AuthLayout>
    )
}

export default RegisterPage
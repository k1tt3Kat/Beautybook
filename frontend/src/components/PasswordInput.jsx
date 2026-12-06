import { useState } from 'react'

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder = '••••••••'
}) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>

      <div className="password-input">
        <input
          id={id}
          name={id}
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
        />

        <button
          type="button"
          className="password-toggle"
          onClick={() => setIsVisible((previous) => !previous)}
          aria-label={isVisible ? 'Скрыть пароль' : 'Показать пароль'}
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
            <path d="M2 12S5.5 5 12 5s10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />

            {isVisible && <path d="M3 3L21 21" />}
          </svg>
        </button>
      </div>
    </div>
  )
}

export default PasswordInput
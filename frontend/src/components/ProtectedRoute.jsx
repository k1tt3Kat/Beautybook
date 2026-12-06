import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

function ProtectedRoute() {
  const {
    isAuthenticated,
    isLoading,
    authError
  } = useAuth()

  if (isLoading) {
    return (
      <main>
        <p>Загрузка BeautyBook...</p>
      </main>
    )
  }

  if (authError && !isAuthenticated) {
    return (
      <main>
        <p role="alert">{authError}</p>

        <button onClick={() => window.location.reload()}>
          Повторить попытку
        </button>
      </main>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export default ProtectedRoute
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Navigate
} from 'react-router-dom'

import AuthProvider from './context/AuthProvider'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuth } from './hooks/useAuth'

import Header from './components/Header'
import CollectionPage from './pages/CollectionPage'
import RoutinePage from './pages/RoutinePage'
import StatisticsPage from './pages/StatisticsPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

function MainLayout() {
  return (
    <>
      <Header />
      <Outlet />
    </>
  )
}

function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return <main><p>Загрузка BeautyBook...</p></main>
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>

              <Route
                path="/"
                element={<CollectionPage />}
              />
              <Route
                path="/routine"
                element={<RoutinePage />}
              />
              <Route
                path="/statistics"
                element={<StatisticsPage />}
              />

              <Route
                path="/profile"
                element={<ProfilePage />}
              />

            </Route>
          </Route>

          <Route element={<GuestRoute />}>

            <Route
              path="/login"
              element={<LoginPage />}
            />

            <Route
              path="/register"
              element={<RegisterPage />}
            />

          </Route>

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App

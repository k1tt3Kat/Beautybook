import { useEffect, useState } from 'react'
import { AuthContext } from './authContext'

import {
  registerUser,
  loginUser,
  getCurrentUser,
  logoutUser
} from '../api/auth'

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let isActive = true

    async function restoreSession() {
      try {
        const currentUser = await getCurrentUser()

        if (isActive) {
          setUser(currentUser)
        }
      } catch (error) {
        if (isActive) {
          setUser(null)

          if (error.status !== 401) {
            setAuthError(error.message)
          }
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    restoreSession()

    return () => {
      isActive = false
    }
  }, [])

  async function register(credentials) {
    return registerUser(credentials)
  }

  async function login(credentials) {
    const currentUser = await loginUser(credentials)

    setUser(currentUser)
    setAuthError('')

    return currentUser
  }

  async function logout() {
    await logoutUser()

    setUser(null)
    setAuthError('')
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        authError,
        isAuthenticated: Boolean(user),
        register,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider
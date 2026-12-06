import { apiRequest } from './client'

export function registerUser({ username, email, password }) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      username,
      email,
      password
    })
  })
}

export function loginUser({ email, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password
    })
  })
}

export function getCurrentUser() {
  return apiRequest('/auth/me')
}

export function logoutUser() {
  return apiRequest('/auth/logout', {
    method: 'POST'
  })
}
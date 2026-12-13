import axios from 'axios'
import { invalidateAfterMutation, queryClient } from '../cache/queryClient'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080'
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  async (response) => {
    const method = response.config.method?.toLowerCase()
    if (method && ['post', 'put', 'patch', 'delete'].includes(method)) {
      await invalidateAfterMutation(response.config.url ?? '')
    }
    return response
  },
  (error) => {
    const token = localStorage.getItem('token')
    // A delayed response from a previous account must not end the new session.
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      queryClient.clear()
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api

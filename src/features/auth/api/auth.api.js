import { http } from '../../../lib/http'

const data = (res) => res.data.data

export const authApi = {
  login: (body) => http.post('/auth/login', body).then(data),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me').then(data),
  changePassword: (body) => http.post('/auth/change-password', body).then(data),
  switchCompany: (companyId) => http.post('/auth/switch-company', { companyId }).then(data),
  // F4
  setPin: (body) => http.post('/auth/pin', body).then(data),
  forgotPassword: (identifier) => http.post('/auth/forgot-password', { identifier }).then(data),
  resetPassword: (body) => http.post('/auth/reset-password', body),
  startSupport: (body) => http.post('/auth/support-session', body).then(data),
  endSupport: () => http.post('/auth/end-support').then(data),
}

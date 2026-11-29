/** POS API Gateway. Dev: localhost; production build: api.chek24.uz */
const fromEnv = (import.meta.env.VITE_API_BASE as string | undefined)?.trim().replace(/\/$/, '')

export const API_BASE =
  fromEnv || (import.meta.env.PROD ? 'https://api.chek24.uz' : 'http://localhost:8000')

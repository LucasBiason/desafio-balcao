const configuredUrl = import.meta.env.VITE_API_URL

export const apiBaseUrl = typeof configuredUrl === 'string'
  ? configuredUrl.replace(/\/$/, '')
  : import.meta.env.DEV
    ? ''
    : 'http://localhost:4000'

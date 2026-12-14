import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/ubuntu-sans/wght.css'
import '@fontsource-variable/ubuntu-sans/wght-italic.css'
import '@fontsource-variable/ubuntu-sans-mono/wght.css'
import './styles/index.css'
import { App } from './App'
import { useProgress } from './store/progress'
import { applyTheme, useTheme } from './lib/theme'

applyTheme(useTheme.getState().pref)
void useProgress.getState().hydrate()

// Vite gives BASE_URL with a trailing slash; React Router wants it without.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

// GitHub Pages fallback: 404.html stores the requested path, we restore it here.
const redirect = sessionStorage.getItem('lml-redirect')
if (redirect) {
  sessionStorage.removeItem('lml-redirect')
  history.replaceState(null, '', redirect)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

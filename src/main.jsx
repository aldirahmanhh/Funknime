import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './donghua-pages.css'
import './mobile-optimizations.css'
import './polish.css'
import App from './App.jsx'

// A tab opened before a deploy asks for chunks that no longer exist. Reload
// once to pick up the new build; the timestamp guard prevents a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'fnk_chunk_reload'
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 30_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return
  }
  event.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import BottomBar from './components/BottomBar'
import ErrorBoundary from './components/ErrorBoundary'
import Footer from './components/Footer'
import Header from './components/Header'
import Home from './components/Home'
import InstallBanner from './components/InstallBanner'
import MaintenancePage from './components/MaintenancePage'
import NotFound from './components/NotFound'
import RouteEffects from './components/RouteEffects'
import { AccountProvider } from './services/account'
import { checkNewEpisodes } from './services/newEpisodes'
import './App.css'

const IS_MAINTENANCE = import.meta.env.VITE_MAINTENANCE_MODE === 'true'

// Home is the landing route and stays in the main bundle. Watch pulls in the
// video player, by far the biggest dependency.
const Ongoing = lazy(() => import('./components/Ongoing'))
const Completed = lazy(() => import('./components/Completed'))
const DonghuaOngoing = lazy(() => import('./components/DonghuaOngoing'))
const DonghuaCompleted = lazy(() => import('./components/DonghuaCompleted'))
const DonghuaDetail = lazy(() => import('./components/DonghuaDetail'))
const DonghuaGenres = lazy(() => import('./components/DonghuaGenres'))
const DonghuaGenreFilter = lazy(() => import('./components/DonghuaGenreFilter'))
const DonghuaAZList = lazy(() => import('./components/DonghuaAZList'))
const UnifiedSearch = lazy(() => import('./components/UnifiedSearch'))
const QuickSearch = lazy(() => import('./components/QuickSearch'))
const AnimeDetail = lazy(() => import('./components/AnimeDetail'))
const Watch = lazy(() => import('./components/Watch'))
const Genres = lazy(() => import('./components/Genres'))
const AZList = lazy(() => import('./components/AZList'))
const Schedule = lazy(() => import('./components/Schedule'))
const MyList = lazy(() => import('./components/MyList'))
const WatchHistory = lazy(() => import('./components/WatchHistory'))
const Account = lazy(() => import('./components/Account'))
const RandomPick = lazy(() => import('./components/RandomPick'))
const Komik = lazy(() => import('./components/Komik'))
const KomikDetail = lazy(() => import('./components/KomikDetail'))
const KomikReader = lazy(() => import('./components/KomikReader'))
const KomikGenres = lazy(() => import('./components/KomikGenres'))
const KomikBerwarna = lazy(() => import('./components/KomikBerwarna'))
const KomikByType = lazy(() => import('./components/KomikByType'))

const NEW_EPISODE_DELAY_MS = 4000

const RouteFallback = () => (
  <div className="loading-container" role="status">
    <div className="spinner" aria-hidden="true" />
    <span className="visually-hidden">Memuat halaman...</span>
  </div>
)

const isTyping = (target) => target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)

const Shell = () => {
  const { pathname } = useLocation()
  const [searching, setSearching] = useState(false)
  const openSearch = useCallback(() => setSearching(true), [])

  useEffect(() => {
    const onKey = (e) => {
      const combo = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (!combo && (e.key !== '/' || isTyping(e.target))) return
      e.preventDefault()
      setSearching(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // After the page had its turn: the check shares the request limit.
  useEffect(() => {
    const timer = setTimeout(checkNewEpisodes, NEW_EPISODE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [pathname])

  const reading = pathname.startsWith('/komik/read/')
  const watching = pathname.startsWith('/watch/')
  return (
    <div className={`app${reading ? ' app--reading' : ''}`}>
      <RouteEffects />
      <a href="#main-content" className="skip-link">Lewati ke konten</a>
      {!reading && <Header onSearch={openSearch} />}
      <main id="main-content">
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/ongoing" element={<Ongoing />} />
              <Route path="/completed" element={<Completed />} />
              <Route path="/donghua-ongoing" element={<DonghuaOngoing />} />
              <Route path="/donghua-completed" element={<DonghuaCompleted />} />
              <Route path="/donghua-genres" element={<DonghuaGenres />} />
              <Route path="/donghua-genre/:slug" element={<DonghuaGenreFilter />} />
              <Route path="/donghua-az" element={<DonghuaAZList />} />
              <Route path="/donghua/:slug" element={<DonghuaDetail />} />
              <Route path="/genres" element={<Genres />} />
              <Route path="/az-list" element={<AZList />} />
              <Route path="/schedule" element={<Schedule />} />
              <Route path="/daftar" element={<MyList />} />
              <Route path="/bookmark" element={<Navigate to="/daftar" replace />} />
              <Route path="/history" element={<WatchHistory />} />
              <Route path="/akun" element={<Account />} />
              <Route path="/acak" element={<RandomPick />} />
              <Route path="/search" element={<UnifiedSearch />} />
              <Route path="/anime/:animeId" element={<AnimeDetail />} />
              <Route path="/anime/:provider/:animeId" element={<AnimeDetail />} />
              <Route path="/watch/:episodeId" element={<Watch />} />
              <Route path="/komik" element={<Komik />} />
              <Route path="/komik/genres" element={<KomikGenres />} />
              <Route path="/komik/berwarna" element={<KomikBerwarna />} />
              <Route path="/komik/type/:type" element={<KomikByType />} />
              <Route path="/komik/:slug" element={<KomikDetail />} />
              <Route path="/komik/read/:chapterSlug" element={<KomikReader />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!reading && <Footer />}
      {!reading && <BottomBar />}
      {/* Hidden, not unmounted: the browser offers installation only once. */}
      <InstallBanner hidden={reading || watching} />
      {searching && <Suspense fallback={null}><QuickSearch onClose={() => setSearching(false)} /></Suspense>}
    </div>
  )
}

const App = () => (IS_MAINTENANCE ? <MaintenancePage /> : <AccountProvider><Shell /></AccountProvider>)

export default App

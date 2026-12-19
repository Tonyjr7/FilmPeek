import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import './ai-features.css';
import Header from './components/Header';
import Home from './pages/Home';
import Footer from './components/Footer';
import SearchPage from './components/SearchPage';
import LoginPage from './pages/Login';
import SignupPage from './pages/SignUp';
import FavoritesPage from './pages/FavoritesPage';
import WatchListPage from './pages/WatchlistPage';
import WatchlistDetailsPage from './pages/WatchListDetailPage';
import Profile from './pages/ProfilePage';
import WatchMovie from './pages/watchMovie';
import SeriesPage from './pages/SeriesPage';
import LinkDevice from './pages/LinkDevice';
import Remote from './pages/Remote';
import useAnalytics from './hooks/useAnalytics';
import useTvNavigation from './tv/useTvNavigation';
import useRemoteReceiver from './tv/useRemoteReceiver';
import { isTv, switchTvMode } from './tv/tvMode';

// A short address to type on a TV whose browser isn't recognised
function EnableTvMode() {
  useEffect(() => {
    // Straight to the QR code, so the phone remote is ready from the start
    switchTvMode(true, localStorage.getItem('token') ? '/' : '/login');
  }, []);
  return null;
}

function App() {
  useAnalytics();
  useTvNavigation();
  useRemoteReceiver();
  const location = useLocation();
  const isWatchPage = location.pathname.startsWith('/watch/');
  const isRemotePage = location.pathname === '/remote';

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {!(isTv && isWatchPage) && !isRemotePage && <Header />}
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/series" element={<SeriesPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/watchlist" element={<WatchListPage />} />
          <Route path="/watchlist/:id" element={<WatchlistDetailsPage />} />
          <Route path="/watch/tv/:id" element={<WatchMovie isSeries={true} />} />
          <Route path="/watch/:id" element={<WatchMovie />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/link" element={<LinkDevice />} />
          <Route path="/remote" element={<Remote />} />
          <Route path="/tv" element={<EnableTvMode />} />
          <Route path="/signup" element={<SignupPage />} />
        </Routes>
      </main>
      {!isWatchPage && !isRemotePage && <Footer />}
    </div>
  );
}

export default App;

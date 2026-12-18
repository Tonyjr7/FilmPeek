import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { withNext } from '../utils/loginRedirect';
import { isTv } from '../tv/tvMode';
import { goBack } from '../tv/useTvNavigation';

function LoginPrompt({ children }) {
  const { pathname, search } = useLocation();
  return (
    <div className="h-screen bg-black text-white flex flex-col items-center justify-center text-center space-y-4">
      <span className="text-6xl">😢</span>
      <p className="text-lg">{children}</p>
      <Link
        to={withNext('/login', pathname + search)}
        replace
        data-autofocus
        className="px-6 py-3 rounded-md bg-amber-500 text-black font-semibold"
      >
        Log in
      </Link>
    </div>
  );
}

const WatchMovie = ({ isSeries = false }) => {
  const { id, type } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const season = queryParams.get('s') || '1';
  const episode = queryParams.get('e') || '1';

  const token = localStorage.getItem('token');
  // Check token expiration
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (payload.exp && Date.now() >= payload.exp * 1000) {
        localStorage.removeItem('token');
        return (
          <LoginPrompt>Your session has expired. Please log in again.</LoginPrompt>
        );
      }
    } catch (e) {
      console.error('Failed to decode token', e);
    }
  }
  const mediaType = isSeries || type === 'tv' ? 'tv' : 'movie';

  if (!token) {
    return (
      <LoginPrompt>
        You need to be logged in to watch this {mediaType === 'tv' ? 'series' : 'movie'}.
      </LoginPrompt>
    );
  }

  const mediaQuery = "?v=3.2.0&n=Filmpeek&o=https%3A%2F%2Ffilmpeek.vercel.app"

  const embedPath =
    mediaType === 'tv' ? `tv/${id}/${season}/${episode}` : `movie/${id}`;

  const videoURL = `${process.env.REACT_APP_WATCH_URL}/${embedPath}`;

  return (
    <div className="h-screen w-full bg-black flex flex-col">
      {isTv && (
        <div className="flex-shrink-0 p-2">
          <button
            onClick={() => goBack(navigate)}
            className="px-4 py-2 rounded-md bg-zinc-800 text-white font-semibold"
          >
            ← Back
          </button>
        </div>
      )}
      <iframe
        // Hand the remote to the player, so OK and the arrows control the video
        onLoad={(e) => isTv && e.currentTarget.focus()}
        src={videoURL}
        allowFullScreen
        className="w-full flex-1 min-h-0 border-0"
        title={mediaType === 'tv' ? `Watch TV Series S${season} E${episode}` : 'Watch Movie'}
      ></iframe>
    </div>
  );
};

export default WatchMovie;

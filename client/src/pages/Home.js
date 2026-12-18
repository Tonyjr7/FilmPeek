import { useEffect, useState } from 'react';
import Hero from '../components/Hero';
import MovieCardRow from '../components/MovieCardRow';
import MovieModal from '../components/MovieModal';
import axios from 'axios';
import SeriesCTA from '../components/SeriesCTA';
import AIMovieMatch from '../components/AIMovieMatch';

const BASEURL = process.env.REACT_APP_BASE_URL;
const MAX_SPLASH_MS = 8000;

// Only show the splash once per visit, not every time Home is opened
let splashDone = false;

function Home() {
  const [showSplash, setShowSplash] = useState(!splashDone);
  const [selectedMovie, setSelectedMovie] = useState(null);

  useEffect(() => {
    if (splashDone) return undefined;
    const hideSplash = () => {
      splashDone = true;
      setShowSplash(false);
    };
    // Never leave the user stuck on the splash if the server doesn't answer
    const timer = setTimeout(hideSplash, MAX_SPLASH_MS);

    const wakeServer = async () => {
      try {
        await axios.get('https://filmpeek.fly.dev/api/movie/popular-movies');
      } catch (err) {
        console.error('Backend still sleeping...');
      } finally {
        hideSplash();
      }
    };

    wakeServer();
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {showSplash && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
          <img src="/filmpeek.png" alt="FilmPeek" className="w-40 h-auto" />
        </div>
      )}

      <Hero />
      <SeriesCTA />

      {/* AI Movie Match Feature */}
      <AIMovieMatch onMovieSelect={(movie) => setSelectedMovie(movie)} />

      <MovieCardRow
        title="Top 10 Popular Movies"
        endpoint={`${BASEURL}/movie/popular-movies`}
      />
      <MovieCardRow
        title="Recommended For You"
        endpoint={`${BASEURL}/movie/user/recommendations`}
      />
      <MovieCardRow
        title="Trending Movies"
        endpoint={`${BASEURL}/movie/trending`}
      />
      <MovieCardRow
        title="Top Rated Movies"
        endpoint={`${BASEURL}/movie/top-rated`}
      />

      {/* Modal triggered by AI Match results */}
      {selectedMovie && (
        <MovieModal
          movie={selectedMovie}
          onClose={() => setSelectedMovie(null)}
          similarMovies={[]}
          onMovieSelect={(m) => setSelectedMovie(m)}
        />
      )}
    </>
  );
}

export default Home;


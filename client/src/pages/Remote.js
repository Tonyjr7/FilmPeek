import { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowUturnLeftIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  HomeIcon,
} from '@heroicons/react/24/solid';
import { sendRemoteCommand } from '../utils/api';
import { withNext } from '../utils/loginRedirect';

const KEY =
  'flex items-center justify-center select-none bg-zinc-800 active:bg-amber-500 active:text-black';

const ARROWS = [
  ['up', 'Up', ChevronUpIcon, 'col-start-2 row-start-1 rounded-t-3xl'],
  ['left', 'Left', ChevronLeftIcon, 'col-start-1 row-start-2 rounded-l-3xl'],
  ['right', 'Right', ChevronRightIcon, 'col-start-3 row-start-2 rounded-r-3xl'],
  ['down', 'Down', ChevronDownIcon, 'col-start-2 row-start-3 rounded-b-3xl'],
];

// Turns a phone into a remote for a TV signed in to the same account
export default function Remote() {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [signedOut, setSignedOut] = useState(false);
  const queue = useRef(Promise.resolve());

  if (signedOut || !localStorage.getItem('token')) {
    return <Navigate to={withNext('/login', '/remote')} replace />;
  }

  // One at a time, so quick taps arrive in the order they were made
  const send = (command) => {
    if (navigator.vibrate) navigator.vibrate(15);
    queue.current = queue.current.then(async () => {
      try {
        const { data } = await sendRemoteCommand(command);
        setProblem(
          data.tvConnected
            ? ''
            : 'No TV found. Open FilmPeek on your TV and sign in to this account.',
        );
      } catch (err) {
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          localStorage.removeItem('token');
          setSignedOut(true);
          return;
        }
        setProblem('Could not reach FilmPeek. Check your connection.');
      }
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (text.trim()) send({ type: 'text', text: text.trim() });
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-6 py-6"
      style={{ touchAction: 'manipulation' }}
    >
      <h1 className="text-2xl font-bold">TV remote</h1>
      <p className="mt-2 h-12 text-center text-sm text-amber-400" role="status">
        {problem}
      </p>

      <div className="grid grid-cols-3 grid-rows-3 w-64 h-64">
        {ARROWS.map(([type, label, Icon, position]) => (
          <button
            key={type}
            aria-label={label}
            onClick={() => send({ type })}
            className={`${KEY} ${position}`}
          >
            <Icon className="w-10 h-10" />
          </button>
        ))}
        <button
          onClick={() => send({ type: 'ok' })}
          className="col-start-2 row-start-2 select-none bg-amber-500 active:bg-amber-300 text-black text-2xl font-bold"
        >
          OK
        </button>
      </div>

      <div className="mt-8 flex space-x-4 w-64">
        <button
          onClick={() => send({ type: 'back' })}
          className={`${KEY} flex-1 h-14 rounded-xl font-semibold`}
        >
          <ArrowUturnLeftIcon className="w-5 h-5 mr-2" />
          Back
        </button>
        <button
          onClick={() => send({ type: 'home' })}
          className={`${KEY} flex-1 h-14 rounded-xl font-semibold`}
        >
          <HomeIcon className="w-5 h-5 mr-2" />
          Home
        </button>
      </div>

      <form onSubmit={handleSearch} className="mt-8 flex w-full max-w-sm">
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search on the TV"
          aria-label="Search on the TV"
          maxLength={100}
          className="min-w-0 flex-1 p-3 rounded-l-xl bg-zinc-900 border border-zinc-700 text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <button
          type="submit"
          className="px-5 rounded-r-xl bg-amber-500 text-black font-semibold"
        >
          Send
        </button>
      </form>

      <Link to="/" className="mt-8 text-sm text-gray-400 underline">
        Leave remote
      </Link>
    </div>
  );
}

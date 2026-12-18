import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { approveDeviceLogin } from '../utils/api';
import { withNext } from '../utils/loginRedirect';

// Opened on the phone by scanning the TV's QR code
export default function LinkDevice() {
  const { pathname, search } = useLocation();
  const scannedCode = new URLSearchParams(search).get('code') || '';
  const [code, setCode] = useState(scannedCode.toUpperCase());
  const [status, setStatus] = useState('idle'); // idle, saving, done
  const [error, setError] = useState('');

  if (!localStorage.getItem('token')) {
    return <Navigate to={withNext('/login', pathname + search)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('saving');
    try {
      await approveDeviceLogin(code);
      setStatus('done');
    } catch (err) {
      const httpStatus = err.response?.status;
      if (httpStatus === 401 || httpStatus === 403) {
        // This phone's own login has expired, so the next render asks for it
        localStorage.removeItem('token');
      } else {
        setError(
          err.response?.data?.message ||
            'Could not reach FilmPeek. Please try again.',
        );
      }
      setStatus('idle');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black px-4">
      <div className="bg-zinc-900 rounded-lg max-w-md w-full p-8 text-center">
        {status === 'done' ? (
          <>
            <h1 className="text-3xl font-bold mb-4">Your TV is signed in</h1>
            <p className="text-gray-300">
              It will continue in a few seconds. You can close this page.
            </p>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <h1 className="text-3xl font-bold mb-4">Sign in your TV</h1>
            <label htmlFor="tv-code" className="block text-gray-300 mb-4">
              {scannedCode
                ? 'Make sure this matches the code on your TV.'
                : 'Enter the code shown on your TV.'}
            </label>
            <input
              id="tv-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck="false"
              maxLength={7}
              required
              className="w-full p-3 mb-4 text-center text-3xl font-bold tracking-widest rounded-md bg-black border border-zinc-700 text-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            {error && (
              <p className="mb-4 text-red-400" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={status === 'saving'}
              className="w-full py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-black font-semibold disabled:opacity-60"
            >
              {status === 'saving' ? 'Signing in...' : 'Sign in TV'}
            </button>
            <p className="mt-4 text-sm text-gray-400">
              Only continue if this is your own TV. It will have access to your
              account.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

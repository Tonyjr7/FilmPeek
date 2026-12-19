import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { pollDeviceLogin, startDeviceLogin } from '../utils/api';
import { getNextPath } from '../utils/loginRedirect';

// Shown on the TV: scan the code with a phone to sign in without typing
export default function TvLogin({ onUsePassword }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [login, setLogin] = useState(null);
  const [status, setStatus] = useState('loading'); // loading, waiting, approved, error
  const [attempt, setAttempt] = useState(0);

  const restart = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    let timer;

    const poll = async ({ deviceCode, interval }) => {
      try {
        const { data } = await pollDeviceLogin(deviceCode);
        if (cancelled) return;
        if (data.status === 'approved') {
          localStorage.setItem('token', data.token);
          setStatus('approved');
          timer = setTimeout(
            () => navigate(getNextPath(search), { replace: true }),
            1200,
          );
          return;
        }
        if (data.status === 'expired') {
          restart();
          return;
        }
      } catch {
        // A dropped connection should not end the login; try again next time
      }
      if (!cancelled) {
        timer = setTimeout(
          () => poll({ deviceCode, interval }),
          interval * 1000,
        );
      }
    };

    const start = async () => {
      setStatus('loading');
      try {
        const { data } = await startDeviceLogin();
        if (cancelled) return;
        setLogin(data);
        setStatus('waiting');
        timer = setTimeout(() => poll(data), data.interval * 1000);
      } catch {
        if (!cancelled) setStatus('error');
      }
    };
    start();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt, navigate, restart, search]);

  const { origin, host } = window.location;

  return (
    <div className="min-h-screen flex items-center justify-center px-6 pt-28 pb-10">
      <div className="max-w-5xl w-full flex flex-col md:flex-row items-center justify-center">
        <div className="bg-white p-5 rounded-2xl flex-shrink-0 w-72 h-72 flex items-center justify-center text-black text-center">
          {status === 'waiting' && (
            <QRCodeSVG
              value={`${origin}/link?code=${login.userCode}`}
              title="QR code to sign in"
              style={{ width: '100%', height: '100%' }}
            />
          )}
          {status === 'loading' && <p>Getting your code...</p>}
          {status === 'approved' && (
            <p className="text-2xl font-bold text-green-700">Signed in</p>
          )}
          {status === 'error' && (
            <p>Could not get a code. Check your connection.</p>
          )}
        </div>

        <div className="mt-8 md:mt-0 md:ml-14">
          <h1 className="text-4xl font-bold mb-6">Sign in with your phone</h1>
          <ol className="text-xl text-gray-300 space-y-3 list-decimal pl-6">
            <li>Point your phone's camera at the QR code.</li>
            <li>Open the link and log in if you're asked to.</li>
            <li>Check the code matches, then tap Sign in TV.</li>
            <li>Your phone becomes the remote.</li>
          </ol>
          {status === 'waiting' && (
            <p className="mt-6 text-lg text-gray-400">
              No camera? Go to{' '}
              <span className="text-white font-semibold">{host}/link</span> and
              enter
              <span className="block mt-2 text-5xl font-bold tracking-widest text-amber-400">
                {login.userCode.slice(0, 3)}-{login.userCode.slice(3)}
              </span>
            </p>
          )}
          <div className="mt-8 flex flex-wrap">
            {status === 'error' && (
              <button
                data-autofocus
                onClick={restart}
                className="mr-4 mb-3 px-6 py-3 rounded-md bg-amber-500 text-black font-semibold"
              >
                Try again
              </button>
            )}
            <button
              data-autofocus
              onClick={onUsePassword}
              className="mb-3 px-6 py-3 rounded-md bg-zinc-800 text-white font-semibold hover:bg-zinc-700"
            >
              Use email and password
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

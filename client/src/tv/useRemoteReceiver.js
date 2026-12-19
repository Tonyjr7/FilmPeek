import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { pollRemoteCommands } from '../utils/api';
import { isTv } from './tvMode';
import { isTextField, moveFocus, pressBack, pressOk } from './useTvNavigation';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setText(input, text) {
  // Set through the prototype so React notices the change
  const { set } = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    'value',
  );
  set.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function enterText(text, navigate) {
  let field = document.activeElement;
  if (!isTextField(field) && window.location.pathname === '/search') {
    field = document.querySelector('main input');
  }
  if (field && isTextField(field)) setText(field, text);
  else navigate(`/search?q=${encodeURIComponent(text)}`);
}

function run({ type, text }, navigate) {
  if (type === 'ok') pressOk();
  else if (type === 'back') pressBack(navigate);
  else if (type === 'home') navigate('/');
  else if (type === 'text') enterText(text, navigate);
  else moveFocus(type, { scrollIfStuck: true });
}

// Lets a phone signed in to the same account control this TV (see pages/Remote.js).
// Needed because some TV browsers turn the arrow keys into a mouse pointer
// and never tell the page about them.
export default function useRemoteReceiver() {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  });

  useEffect(() => {
    if (!isTv) return undefined;
    let stopped = false;

    const listen = async () => {
      let seq;
      while (!stopped) {
        if (!localStorage.getItem('token') || document.hidden) {
          seq = undefined;
          await sleep(1000);
          continue;
        }
        try {
          const { data } = await pollRemoteCommands(seq);
          if (stopped) return;
          seq = data.seq;
          for (const command of data.commands) {
            run(command, (...args) => navigateRef.current(...args));
          }
        } catch {
          await sleep(3000);
        }
      }
    };
    listen();

    return () => {
      stopped = true;
    };
  }, []);
}

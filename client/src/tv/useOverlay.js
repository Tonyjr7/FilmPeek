import { useEffect, useRef } from 'react';
import { isTv } from './tvMode';
import { focusElement } from './useTvNavigation';

let nextId = 1;

// For popups: Back (remote, phone or browser) closes the popup instead of leaving
// the page, and on TVs the highlight moves into it and returns afterwards.
// Put the returned ref and a data-overlay attribute on the popup's root element.
export default function useOverlay(onClose) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const id = nextId++;
    const isOnTop = () => window.history.state?.overlay === id;
    let pushed = false;

    // Deferred so StrictMode's mount/unmount/mount only adds one history entry
    const timer = setTimeout(() => {
      const state = window.history.state;
      // idx is React Router's position counter
      window.history.pushState(
        { ...state, idx: (state?.idx ?? 0) + 1, overlay: id },
        '',
      );
      pushed = true;
    }, 0);

    const onPopState = () => {
      // Still on top means a popup above this one was closed
      if (pushed && !isOnTop()) onCloseRef.current();
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPopState);
      // Closed with a button: drop the entry added above
      if (pushed && isOnTop()) window.history.back();
    };
  }, []);

  useEffect(() => {
    if (!isTv) return undefined;
    const previous = document.activeElement;
    const first = ref.current?.querySelector('[data-autofocus]');
    if (first) focusElement(first);
    return () => {
      if (
        previous &&
        previous !== document.body &&
        document.contains(previous)
      ) {
        focusElement(previous);
      }
    };
  }, []);

  return ref;
}

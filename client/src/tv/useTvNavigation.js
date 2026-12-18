import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isTv } from './tvMode';
import { findNext, getFocusable, getScope } from './spatial';

const ARROWS = {
  ArrowLeft: 'left',
  ArrowUp: 'up',
  ArrowRight: 'right',
  ArrowDown: 'down',
  // Some TV browsers only report key codes
  37: 'left',
  38: 'up',
  39: 'right',
  40: 'down',
};
const BACKSPACE = 8;
// Escape, Backspace, webOS Back, Tizen Back. Where Back is handled by the
// TV's browser itself, it arrives as ordinary history navigation instead.
const BACK_KEY_CODES = [27, BACKSPACE, 461, 10009];

const isTextField = (el) =>
  el.tagName === 'TEXTAREA' ||
  (el.tagName === 'INPUT' &&
    !/^(button|submit|checkbox|radio)$/.test(el.type));

export function focusElement(el) {
  el.focus({ preventScroll: true });
  if (el.closest('header')) window.scrollTo(0, 0);
  else el.scrollIntoView({ block: 'center', inline: 'center' });
}

function isInView(el) {
  const r = el.getBoundingClientRect();
  return (
    r.bottom > 0 &&
    r.top < window.innerHeight &&
    r.right > 0 &&
    r.left < window.innerWidth
  );
}

function focusFirst() {
  const scope = getScope();
  const page = getFocusable(scope).filter((el) => !el.closest('header'));
  const target =
    scope.querySelector('[data-autofocus]') || page.find(isInView) || page[0];
  if (!target) return false;
  // Don't move the page if the target is already showing
  if (isInView(target)) target.focus({ preventScroll: true });
  else focusElement(target);
  return true;
}

const nothingFocused = () =>
  !document.activeElement ||
  document.activeElement === document.body ||
  !getScope().contains(document.activeElement);

// Leave left/right to a text field until its cursor reaches the edge
function caretCanMove(el, direction) {
  if (!isTextField(el) || !el.value) return false;
  if (direction !== 'left' && direction !== 'right') return false;
  // Email fields do not expose the cursor position
  if (el.selectionStart === null) return true;
  return direction === 'left'
    ? el.selectionStart > 0
    : el.selectionEnd < el.value.length;
}

export function goBack(navigate) {
  if (window.history.state?.idx > 0) navigate(-1);
  else navigate('/', { replace: true });
}

export default function useTvNavigation() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isTv) return undefined;

    const onKeyDown = (e) => {
      if (e.defaultPrevented) return;
      const active = document.activeElement;
      const direction = ARROWS[e.key] || ARROWS[e.keyCode];

      if (direction) {
        if (nothingFocused()) {
          if (focusFirst()) e.preventDefault();
          return;
        }
        if (caretCanMove(active, direction)) return;
        const next = findNext(active, direction);
        // With nothing further that way, the browser scrolls as usual
        if (!next) return;
        e.preventDefault();
        focusElement(next);
        return;
      }

      if (!BACK_KEY_CODES.includes(e.keyCode)) return;
      if (e.keyCode === BACKSPACE && isTextField(active)) return;
      if (document.querySelector('[data-overlay]')) {
        e.preventDefault();
        window.history.back(); // useOverlay closes the popup
      } else if (window.location.pathname !== '/') {
        e.preventDefault();
        goBack(navigate);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  // Put the highlight somewhere useful on each new page
  useEffect(() => {
    if (!isTv) return undefined;
    window.scrollTo(0, 0);
    const initial = document.activeElement;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      const userMoved = !nothingFocused() && document.activeElement !== initial;
      // Give data a moment to load before settling for whatever is on screen
      const ready =
        getScope().querySelector('[data-autofocus]') || tries > 10;
      if (userMoved || (ready && focusFirst()) || tries > 40) {
        clearInterval(timer);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [pathname]);
}

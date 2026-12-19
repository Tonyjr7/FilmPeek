// Picks which element the remote's arrow keys should move to next.

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

function isVisible(el) {
  const { width, height } = el.getBoundingClientRect();
  return (
    width > 0 && height > 0 && getComputedStyle(el).visibility !== 'hidden'
  );
}

// The topmost open popup, or the whole page
export function getScope() {
  const overlays = document.querySelectorAll('[data-overlay]');
  return overlays[overlays.length - 1] || document.body;
}

export function getFocusable(root) {
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (el) => el.tabIndex >= 0 && isVisible(el),
  );
}

// Gap between two ranges on one axis; 0 when they overlap
const gap = (aStart, aEnd, bStart, bEnd) =>
  Math.max(0, bStart - aEnd, aStart - bEnd);
const centerX = (r) => (r.left + r.right) / 2;
const centerY = (r) => (r.top + r.bottom) / 2;

// Returns the index of the best rect in that direction, or -1
export function pickNext(from, rects, direction) {
  const horizontal = direction === 'left' || direction === 'right';
  const sign = direction === 'right' || direction === 'down' ? 1 : -1;

  let best = -1;
  let bestScore = Infinity;
  rects.forEach((to, i) => {
    let score;
    if (horizontal) {
      const distance = sign * (centerX(to) - centerX(from));
      // Left and right stay on the same line, so the end of a row is a stop
      if (
        distance <= 1 ||
        gap(from.top, from.bottom, to.top, to.bottom) > 0
      ) {
        return;
      }
      score = distance + Math.abs(centerY(to) - centerY(from));
    } else {
      // Must be on another line, not just slightly lower on the same one
      const distance = sign === 1 ? to.top - from.bottom : from.top - to.bottom;
      const smallest = Math.min(from.bottom - from.top, to.bottom - to.top);
      if (distance < -smallest / 2) return;
      score =
        Math.max(0, distance) * 3 +
        gap(from.left, from.right, to.left, to.right) +
        Math.abs(centerX(to) - centerX(from)) * 0.1;
    }
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export function findNext(current, direction) {
  const all = getFocusable(getScope()).filter((el) => el !== current);
  const inHeader = all.filter((el) => el.closest('header'));
  const inPage = all.filter((el) => !el.closest('header'));
  const from = current.getBoundingClientRect();

  const pick = (list) =>
    list[
      pickNext(
        from,
        list.map((el) => el.getBoundingClientRect()),
        direction,
      )
    ];

  if (direction === 'left' || direction === 'right') {
    return pick(current.closest('header') ? inHeader : inPage);
  }
  // The header floats over the page, so only go to it once nothing is left above
  return pick(inPage) || (direction === 'up' ? pick(inHeader) : undefined);
}

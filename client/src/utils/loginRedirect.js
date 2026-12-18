// Where to go after login. Only paths on this site are allowed.
export function getNextPath(search) {
  const next = new URLSearchParams(search).get('next');
  return next && /^\/(?![/\\])/.test(next) ? next : '/';
}

export const withNext = (path, next) =>
  next && next !== '/' ? `${path}?next=${encodeURIComponent(next)}` : path;

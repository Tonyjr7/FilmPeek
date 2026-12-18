import { pickNext } from './spatial';
import { isTvBrowser } from './tvMode';
import { getNextPath, withNext } from '../utils/loginRedirect';

const rect = (left, top, width = 100, height = 100) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('pickNext', () => {
  // Two rows of three cards
  const cards = [
    rect(0, 0),
    rect(120, 0),
    rect(240, 0),
    rect(0, 200),
    rect(120, 200),
    rect(240, 200),
  ];

  test('moves one card at a time along a row', () => {
    expect(pickNext(cards[0], cards, 'right')).toBe(1);
    expect(pickNext(cards[2], cards, 'left')).toBe(1);
  });

  test('moves straight up and down between rows', () => {
    expect(pickNext(cards[1], cards, 'down')).toBe(4);
    expect(pickNext(cards[5], cards, 'up')).toBe(2);
  });

  test('stops at the end of a row and at the edges', () => {
    expect(pickNext(cards[2], cards, 'right')).toBe(-1);
    expect(pickNext(cards[0], cards, 'up')).toBe(-1);
    expect(pickNext(cards[4], cards, 'down')).toBe(-1);
  });

  test('prefers the next line over a better aligned one further away', () => {
    const below = [rect(300, 120), rect(0, 600)];
    expect(pickNext(rect(0, 0), below, 'down')).toBe(0);
  });
});

test('recognises TV browsers but not phones or computers', () => {
  expect(
    isTvBrowser(
      'Mozilla/5.0 (Linux; Android 11; SMART TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0 Safari/537.36 VIDAA/6.0(Hisense;SmartTV;55A6)',
    ),
  ).toBe(true);
  expect(
    isTvBrowser(
      'Mozilla/5.0 (Linux; Android 9; Hisense H30) AppleWebKit/537.36 Chrome/90.0 Mobile Safari/537.36',
    ),
  ).toBe(false);
  expect(
    isTvBrowser(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
    ),
  ).toBe(false);
});

test('only redirects to this site after login', () => {
  const next = (value) => getNextPath(`?next=${encodeURIComponent(value)}`);
  expect(next('/link?code=BCDFGH')).toBe('/link?code=BCDFGH');
  expect(next('//evil.example')).toBe('/');
  expect(next('/\\evil.example')).toBe('/');
  expect(next('https://evil.example')).toBe('/');
  expect(getNextPath('')).toBe('/');
  expect(withNext('/login', '/watch/1?s=2')).toBe(
    '/login?next=%2Fwatch%2F1%3Fs%3D2',
  );
});

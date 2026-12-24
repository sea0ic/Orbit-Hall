import {
  Body, Observer, SearchRiseSet, SearchMoonQuarter, Seasons,
} from 'astronomy-engine';

export const MIN_TIME = new Date('-004000-01-01T00:00:00Z');
export const MAX_TIME = new Date('+003000-12-31T23:59:59Z');

const HOUR = 3600000;
const DAY = 24 * HOUR;
const YEAR = 365.2425 * DAY;

export const TIME_SPANS = [
  { key: 'night', label: 'Night', halfMs: 12 * HOUR, short: '+-12h' },
  { key: 'week', label: 'Week', halfMs: 7 * DAY, short: '+-7d' },
  { key: 'year', label: 'Year', halfMs: YEAR, short: '+-1y' },
  { key: 'century', label: 'Century', halfMs: 100 * YEAR, short: '+-100y' },
  { key: 'ages', label: 'Ages', halfMs: 3000 * YEAR, short: '+-3000y' },
];

export const TIME_SPEEDS = [
  { key: 'real', label: '1x', msPerSec: 1000 },
  { key: 'minute', label: '1 min/s', msPerSec: 60000 },
  { key: 'hour', label: '1 h/s', msPerSec: HOUR },
  { key: 'night', label: '6 h/s', msPerSec: 6 * HOUR },
  { key: 'day', label: '1 d/s', msPerSec: DAY },
  { key: 'moon', label: '30 d/s', msPerSec: 30 * DAY },
  { key: 'year', label: '1 yr/s', msPerSec: YEAR },
  { key: 'age', label: '100 yr/s', msPerSec: 100 * YEAR },
  { key: 'epoch', label: '1000 yr/s', msPerSec: 1000 * YEAR },
];

export function clampTime(d) {
  const t = d instanceof Date ? d.getTime() : Number(d);
  if (!Number.isFinite(t)) return new Date();
  return new Date(Math.max(MIN_TIME.getTime(), Math.min(MAX_TIME.getTime(), t)));
}

export function getSpan(key) {
  return TIME_SPANS.find(s => s.key === key) || TIME_SPANS[0];
}

export function getSpeed(key) {
  return TIME_SPEEDS.find(s => s.key === key) || TIME_SPEEDS[2];
}

export function advanceTime(date, direction, speedKey, realMs) {
  const { msPerSec } = getSpeed(speedKey);
  const target = date.getTime() + direction * msPerSec * (realMs / 1000);
  if (!Number.isFinite(target) || Math.abs(target) > 8.64e15) {
    return new Date(direction < 0 ? MIN_TIME : MAX_TIME);
  }
  return clampTime(new Date(target));
}

function utcDate(y, m = 0, d = 1) {
  const out = new Date(0);
  out.setUTCFullYear(y, m, d);
  out.setUTCHours(0, 0, 0, 0);
  return out;
}

export function sliderToTime(value, center, spanKey) {
  return clampTime(new Date(center.getTime() + Number(value) * getSpan(spanKey).halfMs));
}

export function timeToSlider(time, center, spanKey) {
  return Math.max(-1, Math.min(1, (time.getTime() - center.getTime()) / getSpan(spanKey).halfMs));
}

export function formatYear(year) {
  return year < 1 ? `${1 - year} BCE` : `${year}`;
}

const pad = n => String(n).padStart(2, '0');

export function formatTimeLabel(date, spanKey) {
  const y = date.getFullYear();
  const md = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const hhmm = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (spanKey === 'ages') return formatYear(y);
  if (spanKey === 'century') return `${md} ${formatYear(y)}`;
  return `${md} ${formatYear(y)}  ${hhmm}`;
}

export function formatDelta(date) {
  const diff = date.getTime() - Date.now();
  if (Math.abs(diff) < 60000) return 'now';
  const sign = diff < 0 ? '-' : '+';
  let ms = Math.abs(diff);
  const years = Math.floor(ms / YEAR);
  if (years >= 1) return `${sign}${years}y`;
  const days = Math.floor(ms / DAY);
  if (days >= 1) return `${sign}${days}d`;
  const hours = Math.floor(ms / HOUR);
  if (hours >= 1) return `${sign}${hours}h`;
  const mins = Math.floor(ms / 60000);
  return `${sign}${mins}m`;
}

export function formatTick(date, spanKey) {
  const y = date.getFullYear();
  if (spanKey === 'night' || spanKey === 'week') {
    const md = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return `${md} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  return formatYear(y);
}

const MOON_PHASES = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
const SEASON_NAMES = ['Mar Equinox', 'Jun Solstice', 'Sep Equinox', 'Dec Solstice'];

function thinEvents(events, maxCount) {
  if (events.length <= maxCount) return events;
  const stride = Math.ceil(events.length / maxCount);
  return events.filter((_, i) => i % stride === 0);
}

export function getTimelineEvents(center, spanKey, lat, lon) {
  const halfMs = getSpan(spanKey).halfMs;
  const start = new Date(center.getTime() - halfMs);
  const end = new Date(center.getTime() + halfMs);
  const startTime = start.getTime();
  const endTime = end.getTime();
  const inRange = d => d >= startTime && d <= endTime;
  const events = [];

  if (halfMs <= 2 * YEAR) {
    const obs = new Observer(lat, lon, 0);
    if (spanKey !== 'year') {
      for (let t = startTime - DAY; t <= endTime; t += DAY) {
        for (const [dir, label] of [[1, 'Sunrise'], [-1, 'Sunset']]) {
          const hit = SearchRiseSet(Body.Sun, obs, dir, new Date(t), 2);
          if (hit && inRange(hit.date.getTime())) {
            events.push({ time: hit.date, label, kind: 'sun' });
          }
        }
      }
    }
    let q = SearchMoonQuarter(start);
    for (let i = 0; q && i < 80; i++) {
      const d = q.time.date;
      if (d > end) break;
      if (inRange(d.getTime())) {
        events.push({ time: d, label: MOON_PHASES[q.quarter], kind: 'moon' });
      }
      q = SearchMoonQuarter(new Date(d.getTime() + 60000));
    }
    if (spanKey === 'year') {
      const y0 = start.getUTCFullYear();
      const y1 = end.getUTCFullYear();
      for (let y = y0; y <= y1; y++) {
        const s = Seasons(utcDate(y, 2, 1));
        [s.mar_equinox, s.jun_solstice, s.sep_equinox, s.dec_solstice].forEach((hit, i) => {
          if (hit && inRange(hit.date.getTime())) {
            events.push({ time: hit.date, label: SEASON_NAMES[i], kind: 'season' });
          }
        });
      }
    }
    return thinEvents(
      events.sort((a, b) => a.time - b.time),
      spanKey === 'night' ? 12 : 14,
    );
  }

  const stepYears = spanKey === 'ages' ? 500 : 50;
  const y0 = Math.ceil(start.getUTCFullYear() / stepYears) * stepYears;
  const y1 = end.getUTCFullYear();
  for (let y = y0; y <= y1; y += stepYears) {
    const d = utcDate(y, 0, 1);
    if (inRange(d.getTime())) events.push({ time: d, label: formatYear(y), kind: 'epoch' });
  }
  return thinEvents(events, 12);
}

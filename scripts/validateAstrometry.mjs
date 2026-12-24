import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { MakeTime, Observer, Rotation_EQJ_EQD, Horizon, Refraction } from 'astronomy-engine';
import { makeJ2000Rotator } from '../src/utils/astrometry.js';

const here = dirname(fileURLToPath(import.meta.url));
const R2D = 180 / Math.PI;
const D2R = Math.PI / 180;
const MAS_TO_DEG = 1 / 3600000;

const stars = [
  { name: 'Sirius',     ra: 6.7525,  dec: -16.7161, pmra: -546.01, pmdec: -1223.07 },
  { name: 'Canopus',    ra: 6.3992,  dec: -52.6957, pmra:   19.93, pmdec:   23.24 },
  { name: 'Vega',       ra: 18.6156, dec:  38.7837, pmra:  200.94, pmdec:  286.23 },
  { name: 'Betelgeuse', ra: 5.9195,  dec:   7.4071, pmra:   27.54, pmdec:   11.30 },
  { name: 'Rigel',      ra: 5.2423,  dec:  -8.2016, pmra:    1.31, pmdec:    0.50 },
  { name: 'Polaris',    ra: 2.5303,  dec:  89.2641, pmra:   44.48, pmdec:  -11.85 },
  { name: 'Arcturus',   ra: 14.2610, dec:  19.1824, pmra: -1093.45, pmdec: -1999.40 },
  { name: 'Barnard',    ra: 17.9635, dec:   4.6934, pmra: -797.84, pmdec:    0.00 },
];

const locations = [
  { name: 'London',  lat: 51.5074, lon: -0.1278 },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'NYC',     lat: 40.7128, lon: -74.0060 },
  { name: 'Sydney',  lat: -33.8688, lon: 151.2093 },
];

const dates = [
  '2026-12-24T12:00:00Z',
  '2000-01-01T00:00:00Z',
  '1900-06-15T21:00:00Z',
  '1600-07-04T12:00:00Z',
  '-000500-03-21T06:00:00Z',
];

function sepArcsec(alt1, az1, alt2, az2) {
  const a1 = alt1 * D2R, a2 = alt2 * D2R, dAz = (az2 - az1) * D2R;
  const cos = Math.sin(a1) * Math.sin(a2) + Math.cos(a1) * Math.cos(a2) * Math.cos(dAz);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * R2D * 3600;
}

let worst = { arcsec: 0 };
let count = 0, sum = 0;
const byDate = new Map();

for (const dateStr of dates) {
  const date = new Date(dateStr);
  const years = (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525.0 * 100;
  const P = Rotation_EQJ_EQD(MakeTime(date)).rot;

  for (const loc of locations) {
    const rot = makeJ2000Rotator(loc.lat, loc.lon, date);
    const obs = new Observer(loc.lat, loc.lon, 0);
    const time = MakeTime(date);

    for (const s of stars) {
      const raDeg = s.ra * 15 + (s.pmra * MAS_TO_DEG * years) / Math.cos(s.dec * D2R);
      const decDeg = s.dec + s.pmdec * MAS_TO_DEG * years;

      const got = rot(s.ra, s.dec, s.pmra, s.pmdec);
      const r = raDeg * D2R, d = decDeg * D2R;
      const v = [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
      const vd = [0, 0, 0];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) vd[i] += P[j][i] * v[j];
      let raOfDate = Math.atan2(vd[1], vd[0]) * 12 / Math.PI;
      if (raOfDate < 0) raOfDate += 24;
      const decOfDate = Math.asin(vd[2]) * R2D;
      const ref = Horizon(time, obs, raOfDate, decOfDate, 'normal');

      const arcsec = sepArcsec(got.altitude, got.azimuth, ref.altitude, ref.azimuth);
      count++; sum += arcsec;
      if (arcsec > worst.arcsec) worst = { arcsec, dateStr, loc: loc.name, star: s.name, got, ref };
      if (!byDate.has(dateStr)) byDate.set(dateStr, { max: 0, sum: 0, n: 0 });
      const b = byDate.get(dateStr);
      b.max = Math.max(b.max, arcsec); b.sum += arcsec; b.n++;
    }
  }
}

console.log(`Cases: ${count}`);
console.log(`Mean angular error: ${(sum / count).toFixed(3)} arcsec`);
console.log(`Max angular error:  ${worst.arcsec.toFixed(3)} arcsec  (${worst.star}, ${worst.loc}, ${worst.dateStr})`);
for (const [d, b] of byDate) {
  console.log(`  ${d.padEnd(22)} mean ${(b.sum / b.n).toFixed(3)}, max ${b.max.toFixed(3)} arcsec`);
}

function oldHorizon(raH, decD, latD, lonD, ms) {
  const jd = ms / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  let g = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - T * T * T / 38710000;
  g = ((g % 360) + 360) % 360;
  const ha = (((g + lonD) % 360 + 360) % 360 - raH * 15) * D2R;
  const dec = decD * D2R, lat = latD * D2R;
  const alt = Math.asin(Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha));
  const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat) + 1e-12);
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (Math.sin(ha) > 0) az = 2 * Math.PI - az;
  return { altitude: alt * R2D, azimuth: az * R2D };
}

console.log('\nOld worker vs new astrometry (Sirius, London, no proper motion):');
for (const dateStr of ['2026-12-24T12:00:00Z', '-000500-03-21T06:00:00Z']) {
  const date = new Date(dateStr);
  const oldH = oldHorizon(6.7525, -16.7161, 51.5074, -0.1278, date.getTime());
  const newH = makeJ2000Rotator(51.5074, -0.1278, date)(6.7525, -16.7161);
  console.log(`  ${dateStr.padEnd(22)} shift ${sepArcsec(oldH.altitude, oldH.azimuth, newH.altitude, newH.azimuth).toFixed(0)} arcsec`);
}

console.log('\nRefraction (Saemundsson/Meeus, normal P/T):');
for (const alt of [0, 10, 45]) {
  console.log(`  alt ${String(alt).padStart(2)} deg -> +${(Refraction('normal', alt) * 3600).toFixed(1)} arcsec`);
}

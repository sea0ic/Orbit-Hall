import { MakeTime, Observer, Rotation_EQJ_HOR, Refraction } from 'astronomy-engine';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const MAS_TO_RAD = Math.PI / (180 * 3600000);

export function makeJ2000Rotator(lat, lon, date) {
  const m = Rotation_EQJ_HOR(MakeTime(date), new Observer(lat, lon, 0)).rot;
  const e0 = -m[0][1], e1 = -m[1][1], e2 = -m[2][1];
  const n0 =  m[0][0], n1 =  m[1][0], n2 =  m[2][0];
  const u0 =  m[0][2], u1 =  m[1][2], u2 =  m[2][2];

  const jd = date.getTime() / 86400000 + 2440587.5;
  const years = (jd - 2451545.0) / 36525.0 * 100;

  return function j2000ToAltAz(raH, decDeg, pmra, pmdec) {
    let ra = raH * 15 * D2R;
    let dec = decDeg * D2R;

    if (Math.abs(years) > 1e-6 && ((pmra && Math.abs(pmra) < 9999) || (pmdec && Math.abs(pmdec) < 9999))) {
      const dRa  = pmra  && Math.abs(pmra)  < 9999 ? pmra  * MAS_TO_RAD * years : 0;
      const dDec = pmdec && Math.abs(pmdec) < 9999 ? pmdec * MAS_TO_RAD * years : 0;
      ra  += dRa / Math.max(1e-6, Math.cos(dec));
      dec += dDec;
    }

    const cd = Math.cos(dec);
    const vx = cd * Math.cos(ra);
    const vy = cd * Math.sin(ra);
    const vz = Math.sin(dec);

    const E = e0 * vx + e1 * vy + e2 * vz;
    const N = n0 * vx + n1 * vy + n2 * vz;
    const U = u0 * vx + u1 * vy + u2 * vz;

    const altTrue = Math.asin(Math.max(-1, Math.min(1, U))) * R2D;
    const refr = Refraction('normal', altTrue);
    return {
      altitude: altTrue + refr,
      azimuth: ((Math.atan2(E, N) * R2D) + 360) % 360,
    };
  };
}

export function j2000ToHorizon(raH, decDeg, lat, lon, date, pmra, pmdec) {
  return makeJ2000Rotator(lat, lon, date)(raH, decDeg, pmra, pmdec);
}

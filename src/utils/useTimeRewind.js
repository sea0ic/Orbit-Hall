import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MIN_TIME, MAX_TIME, advanceTime, clampTime, getSpan,
  sliderToTime,
} from './timeRewind';

export function useTimeRewind(observingTime, onTimeChange) {
  const [playing, setPlaying] = useState(false);
  const [direction, setDirection] = useState(-1);
  const [speedKey, setSpeedKey] = useState('hour');
  const [spanKey, setSpanKey] = useState('night');
  const [windowCenter, setWindowCenter] = useState(() => new Date());

  const timeRef = useRef(observingTime);
  const centerRef = useRef(windowCenter);
  useEffect(() => { timeRef.current = observingTime; }, [observingTime]);
  useEffect(() => { centerRef.current = windowCenter; }, [windowCenter]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = now => {
      const dt = Math.min(100, now - last);
      last = now;
      const next = advanceTime(timeRef.current, direction, speedKey, dt);
      const half = getSpan(spanKey).halfMs;
      const c = centerRef.current.getTime();
      if (next.getTime() < c - half || next.getTime() > c + half) {
        setWindowCenter(next);
        centerRef.current = next;
      }
      onTimeChange(next, true);
      if (next.getTime() <= MIN_TIME.getTime() || next.getTime() >= MAX_TIME.getTime()) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, direction, speedKey, spanKey, onTimeChange]);

  useEffect(() => {
    if (playing || !observingTime) return;
    const half = getSpan(spanKey).halfMs;
    const c = centerRef.current.getTime();
    const t = observingTime.getTime();
    if (t < c - half || t > c + half) {
      setWindowCenter(observingTime);
      centerRef.current = observingTime;
    }
  }, [observingTime, playing, spanKey]);

  const scrub = useCallback(value => {
    setPlaying(false);
    onTimeChange(sliderToTime(value, centerRef.current, spanKey), true);
  }, [onTimeChange, spanKey]);

  const pickEvent = useCallback(time => {
    setPlaying(false);
    const d = clampTime(new Date(time));
    setWindowCenter(d);
    centerRef.current = d;
    onTimeChange(d, true);
  }, [onTimeChange]);

  const jumpToNow = useCallback(() => {
    setPlaying(false);
    const d = new Date();
    setWindowCenter(d);
    centerRef.current = d;
    onTimeChange(d, false);
  }, [onTimeChange]);

  const step = useCallback(deltaMs => {
    setPlaying(false);
    const d = clampTime(new Date(timeRef.current.getTime() + deltaMs));
    setWindowCenter(d);
    centerRef.current = d;
    onTimeChange(d, true);
  }, [onTimeChange]);

  const togglePlay = useCallback(() => setPlaying(v => !v), []);

  return {
    playing, setPlaying, togglePlay,
    direction, setDirection,
    speedKey, setSpeedKey,
    spanKey, setSpanKey,
    windowCenter, scrub, pickEvent, jumpToNow, step,
  };
}

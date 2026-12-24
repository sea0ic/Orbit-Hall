import { useMemo } from 'react';
import {
  TIME_SPANS, TIME_SPEEDS, getTimelineEvents,
  formatTimeLabel, formatDelta, formatTick,
  sliderToTime, timeToSlider,
} from '../utils/timeRewind';

export default function TimeRewind({
  observingTime, location, isNowMode, playing, direction, speedKey, spanKey,
  windowCenter, onTogglePlay, onSetDirection, onSetSpeed, onSetSpan,
  onScrub, onPickEvent, onNow,
}) {
  const lat = location?.lat ?? 51.5;
  const lon = location?.lon ?? 0;
  const events = useMemo(
    () => getTimelineEvents(windowCenter, spanKey, lat, lon),
    [windowCenter, spanKey, lat, lon],
  );
  const sliderValue = timeToSlider(observingTime, windowCenter, spanKey);
  const centerIsNow = isNowMode;
  const ticks = [-1, -0.5, 0, 0.5, 1].map(v => ({
    pos: (v + 1) * 50,
    label: v === 0 && centerIsNow ? 'NOW' : formatTick(sliderToTime(v, windowCenter, spanKey), spanKey),
  }));

  const selectStyle = {
    background: 'rgba(255,255,255,0.054)',
    border: '1px solid rgba(255,255,255,0.147)',
    borderRadius: 7, padding: '6px 6px', color: '#eeeeee',
    fontSize: '11px', fontFamily: 'Space Mono,monospace',
    outline: 'none', colorScheme: 'dark', cursor: 'pointer',
  };

  return (
    <div className="float-panel konshu-panel" style={{ minWidth: 326 }}>
      <style>{`
        .konshu-range{position:absolute;left:0;right:0;top:22px;width:100%;height:18px;margin:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer;z-index:3}
        .konshu-range::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:linear-gradient(90deg,rgba(144,144,200,0.18),rgba(144,144,200,0.55) 50%,rgba(144,144,200,0.18))}
        .konshu-range::-moz-range-track{height:3px;border-radius:2px;background:rgba(144,144,200,0.4)}
        .konshu-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:13px;height:13px;margin-top:-5px;border-radius:50%;background:#cfcff2;border:2px solid #0a0a0c;box-shadow:0 0 10px rgba(144,144,200,0.7)}
        .konshu-range::-moz-range-thumb{width:13px;height:13px;border-radius:50%;background:#cfcff2;border:2px solid #0a0a0c}
        .konshu-ev{position:absolute;top:12px;transform:translateX(-50%);width:9px;height:9px;border-radius:50%;border:none;padding:0;cursor:pointer;z-index:2;transition:transform 120ms}
        .konshu-ev:hover{transform:translateX(-50%) scale(1.45)}
        .konshu-ev-label{display:none;position:absolute;bottom:14px;left:50%;transform:translateX(-50%);white-space:nowrap;background:rgba(16,16,18,0.94);border:1px solid rgba(255,255,255,0.18);border-radius:5px;padding:2px 6px;color:#e4e4e4;font-size:9px;pointer-events:none;z-index:6}
        .konshu-ev:hover .konshu-ev-label{display:block}
      `}</style>

      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:7 }}>
        <div style={{
          width:24, height:24, borderRadius:6, flexShrink:0,
          background:'rgba(144,144,200,0.14)', border:'1px solid rgba(144,144,200,0.32)',
          display:'flex', alignItems:'center', justifyContent:'center',
        }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
            <path d="M10.6 4.4A4.6 4.6 0 1 0 11 7" stroke="#cfcff2" strokeWidth="1.3" strokeLinecap="round"/>
            <path d="M10.8 1.8v2.9H7.9" stroke="#cfcff2" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div>
          <div style={{ color:'#cfcff2', fontSize:'10px', letterSpacing:'0.08em', textTransform:'uppercase', fontWeight:600 }}>
            Turn Back the Sky
          </div>
        </div>
        <span style={{
          marginLeft:'auto', fontSize:'9px', letterSpacing:'0.08em', fontWeight:600,
          padding:'2px 7px', borderRadius:10, textTransform:'uppercase',
          color: playing ? '#cfcff2' : '#828282',
          background: playing ? 'rgba(144,144,200,0.16)' : 'rgba(255,255,255,0.054)',
          border: `1px solid ${playing ? 'rgba(144,144,200,0.32)' : 'rgba(255,255,255,0.116)'}`,
        }}>
          {playing ? (direction < 0 ? 'Rewinding' : 'Forward') : 'Paused'}
        </span>
      </div>

      <div style={{ display:'flex', alignItems:'baseline', gap:8, marginBottom:9 }}>
        <span style={{ color:'#eeeeee', fontSize:'13px', fontFamily:'Space Mono,monospace', letterSpacing:'0.02em' }}>
          {formatTimeLabel(observingTime, spanKey)}
        </span>
        <span style={{ marginLeft:'auto', color:'#9090c8', fontSize:'10px', fontFamily:'Space Mono,monospace' }}>
          {formatDelta(observingTime)}
        </span>
      </div>

      <div style={{ position:'relative', height:52, marginBottom:8 }}>
        <div style={{ position:'absolute', left:0, right:0, top:26, height:1, background:'rgba(255,255,255,0.116)' }}/>
        <div style={{ position:'absolute', left:'50%', top:21, width:1, height:11, background:'rgba(255,255,255,0.232)' }}/>
        {events.map((ev, i) => {
          const pos = (timeToSlider(ev.time, windowCenter, spanKey) + 1) * 50;
          const color = ev.kind === 'sun' ? '#e8d5a8' : ev.kind === 'moon' ? '#c8d8f8' : '#9090c8';
          return (
            <button key={`${ev.kind}-${ev.time.getTime()}-${i}`} className="konshu-ev"
              style={{ left:`${pos}%`, background:color, boxShadow:`0 0 6px ${color}88` }}
              onClick={() => onPickEvent(ev.time)} title={ev.label}>
              <span className="konshu-ev-label">{ev.label}</span>
            </button>
          );
        })}
        <input type="range" className="konshu-range" min={-1} max={1} step={0.0005}
          value={sliderValue} onChange={e => onScrub(Number(e.target.value))}
          aria-label="Time rewind scrubber"/>
        <div style={{ position:'absolute', left:0, right:0, bottom:0, display:'flex', justifyContent:'space-between' }}>
          {ticks.map((t, i) => (
            <span key={i} style={{
              color: i === 2 ? '#bebebe' : '#7d7d7d', fontSize:'9px',
              fontFamily:'Space Mono,monospace', textAlign: i === 0 ? 'left' : i === 4 ? 'right' : 'center',
            }}>{t.label}</span>
          ))}
        </div>
      </div>

      <div style={{ display:'flex', gap:5, alignItems:'center' }}>
        <button onClick={() => onSetDirection(-direction)} title="Reverse direction (R)" style={{
          height:29, borderRadius:7, padding:'0 8px',
          background:'rgba(255,255,255,0.054)', border:'1px solid rgba(255,255,255,0.147)',
          color:'#cfcff2', cursor:'pointer', fontSize:'11px', fontWeight:600,
          display:'flex', alignItems:'center', gap:4,
        }}>
          {direction < 0 ? '<< Rewind' : 'Forward >>'}
        </button>
        <button onClick={onTogglePlay} title="Play / Pause (Space)" style={{
          height:29, width:32, borderRadius:7, flexShrink:0,
          background: playing ? 'rgba(144,144,200,0.22)' : 'rgba(255,255,255,0.105)',
          border: `1px solid ${playing ? 'rgba(144,144,200,0.42)' : 'rgba(255,255,255,0.189)'}`,
          color: playing ? '#cfcff2' : '#e4e4e4', cursor:'pointer',
          display:'flex', alignItems:'center', justifyContent:'center',
        }}>
          {playing ? <PauseIcon/> : <PlayIcon/>}
        </button>
        <select value={speedKey} onChange={e => onSetSpeed(e.target.value)} title="Playback speed" style={{ ...selectStyle, flex:1 }}>
          {TIME_SPEEDS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <select value={spanKey} onChange={e => onSetSpan(e.target.value)} title="Timeline span" style={{ ...selectStyle, flex:1 }}>
          {TIME_SPANS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button onClick={onNow} title="Return to now" style={{
          height:29, borderRadius:7, padding:'0 9px',
          background:'rgba(255,255,255,0.054)', border:'1px solid rgba(255,255,255,0.147)',
          color:'#a6a6a6', cursor:'pointer', fontSize:'11px', fontWeight:600,
        }}>Now</button>
      </div>
    </div>
  );
}

const PlayIcon = () => (<svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M2.5 1.5l7 4-7 4z" fill="currentColor"/></svg>);
const PauseIcon = () => (<svg width="11" height="11" viewBox="0 0 11 11" fill="none"><rect x="2.5" y="1.5" width="2.2" height="8" rx="0.6" fill="currentColor"/><rect x="6.3" y="1.5" width="2.2" height="8" rx="0.6" fill="currentColor"/></svg>);

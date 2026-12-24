import { useState, useEffect, useMemo, useRef } from 'react';
import { STAR_LORE } from '../data/starLore';
import { CONSTELLATION_LORE } from '../data/constellationLore';
import { PLANET_LORE, PLANET_DEFS } from '../utils/planetCalculations';
import { STARS } from '../data/starCatalogHD';
import { CONSTELLATIONS } from '../data/constellations';

const UI   = "'Inter', system-ui, sans-serif";
const MONO = "'Space Mono', 'Courier New', monospace";
const AMBER = '#dfc394';
const CREAM = '#eee6d8';
const MUTED = '#a89f91';

const PLANET_NAMES = Object.fromEntries(PLANET_DEFS.map(p => [p.id, p.name]));
const STAR_NAMES   = Object.fromEntries(STARS.map(s => [s.id, s.name]));
const STAR_CONST   = Object.fromEntries(STARS.map(s => [s.id, s.constellation]));
const CONST_NAMES  = Object.fromEntries(CONSTELLATIONS.map(c => [c.id, c.name]));

function buildStories() {
  const stories = [];
  for (const [id, lore] of Object.entries(STAR_LORE)) {
    stories.push({
      id: `star-${id}`,
      kind: 'Star',
      title: STAR_NAMES[id] || id,
      subtitle: STAR_CONST[id] || 'Star',
      sections: [
        ['Myth & legend', lore.myth],
        ['History', lore.history],
        ['The science', lore.science],
        ['A striking fact', lore.fact],
      ].filter(([, text]) => text),
    });
  }
  for (const [id, lore] of Object.entries(PLANET_LORE)) {
    stories.push({
      id: `planet-${id}`,
      kind: 'Planet',
      title: PLANET_NAMES[id] || id,
      subtitle: 'Solar System',
      sections: [
        ['Myth & legend', lore.myth],
        ['The science', lore.science],
        ['A striking fact', lore.fact],
      ].filter(([, text]) => text),
    });
  }
  for (const [id, lore] of Object.entries(CONSTELLATION_LORE)) {
    stories.push({
      id: `constellation-${id}`,
      kind: 'Constellation',
      title: CONST_NAMES[id] || id,
      subtitle: 'Constellation',
      sections: [
        ['Myth & legend', lore.myth],
        ['A striking fact', lore.fact],
      ].filter(([, text]) => text),
    });
  }
  return stories;
}

const ALL_STORIES = buildStories();

function initials(title) {
  return title.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

export default function LoresPage({ onClose }) {
  const [kind, setKind]   = useState('All');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const h = e => {
      if (e.key === 'Escape') {
        if (active) setActive(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_STORIES.filter(s => {
      if (kind !== 'All' && s.kind !== kind) return false;
      if (!q) return true;
      return (s.title + ' ' + s.subtitle + ' ' + s.kind + ' ' +
        s.sections.map(([, t]) => t).join(' ')).toLowerCase().includes(q);
    });
  }, [kind, search]);

  const counts = useMemo(() => ({
    All: ALL_STORIES.length,
    Star: ALL_STORIES.filter(s => s.kind === 'Star').length,
    Constellation: ALL_STORIES.filter(s => s.kind === 'Constellation').length,
    Planet: ALL_STORIES.filter(s => s.kind === 'Planet').length,
  }), []);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 600,
      background: `
        radial-gradient(ellipse 80% 55% at 50% -5%, rgba(223,195,148,0.10), transparent 70%),
        radial-gradient(1px 1px at 12% 18%, rgba(255,245,225,0.35), transparent),
        radial-gradient(1px 1px at 82% 12%, rgba(255,245,225,0.28), transparent),
        radial-gradient(1px 1px at 68% 34%, rgba(255,245,225,0.22), transparent),
        radial-gradient(1px 1px at 26% 62%, rgba(255,245,225,0.20), transparent),
        radial-gradient(1px 1px at 90% 72%, rgba(255,245,225,0.25), transparent),
        #0e1118
      `,
      color: CREAM,
      fontFamily: UI,
      animation: 'loresFade 220ms ease',
      overflowY: 'auto',
    }}>
      <style>{`@keyframes loresFade{from{opacity:0}to{opacity:1}}`}</style>

      <div style={{ maxWidth: 920, margin: '0 auto', padding: '22px 24px 80px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 38 }}>
          <button onClick={() => active ? setActive(null) : onClose()} style={navBtn}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9 2.5L4.5 7 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            {active ? 'All stories' : 'Back to sky'}
          </button>
          <span style={{ marginLeft: 'auto', color: MUTED, fontSize: '11px', fontFamily: MONO }}>
            {ALL_STORIES.length} stories
          </span>
        </div>

        {!active ? (
          <>
            <div style={{ marginBottom: 30 }}>
              <div style={{ color: AMBER, fontSize: '11px', fontFamily: MONO, letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: 10 }}>
                Myths & legends of the night sky
              </div>
              <h1 style={{ margin: 0, fontSize: '34px', fontWeight: 500, letterSpacing: '-0.02em', color: CREAM }}>
                Lores
              </h1>
              <p style={{ margin: '10px 0 0', color: MUTED, fontSize: '14px', lineHeight: 1.6, maxWidth: 560 }}>
                The stories humanity has told about the stars, planets, and constellations — from ancient
                myth and navigation to the strange truths astronomy has uncovered. Pick a story to settle in.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ flex: '1 1 240px', position: 'relative' }}>
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search stories, myths, names…"
                  style={{ ...inputStyle, paddingLeft: 36 }}
                />
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.5, pointerEvents: 'none' }}>
                  <circle cx="6" cy="6" r="4.5" stroke={CREAM} strokeWidth="1.4"/>
                  <path d="M9.5 9.5l2.5 2.5" stroke={CREAM} strokeWidth="1.4" strokeLinecap="round"/>
                </svg>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 30 }}>
              {['All', 'Star', 'Constellation', 'Planet'].map(k => (
                <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                  {k === 'All' ? 'All stories' : k + 's'} · {counts[k]}
                </Chip>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: MUTED }}>
                <p style={{ fontSize: '15px', margin: 0 }}>No stories match that search.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
                {filtered.map(s => (
                  <button key={s.id} onClick={() => setActive(s)} style={cardStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 13 }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'rgba(223,195,148,0.10)',
                        border: '1px solid rgba(223,195,148,0.28)',
                        color: AMBER, fontSize: '11px', fontFamily: MONO,
                      }}>{initials(s.title)}</div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '15px', fontWeight: 500, color: CREAM }}>{s.title}</div>
                        <div style={{ fontSize: '11px', color: MUTED, marginTop: 2 }}>
                          {s.kind} · {s.subtitle}
                        </div>
                      </div>
                    </div>
                    <p style={{
                      margin: 0, fontSize: '12.5px', lineHeight: 1.65, color: 'rgba(238,230,216,0.68)',
                      display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    }}>{s.sections[0][1]}</p>
                    <div style={{ marginTop: 13, fontSize: '11px', color: AMBER, fontFamily: MONO }}>
                      Read story →
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <article style={{ maxWidth: 700 }}>
            <div style={{ color: AMBER, fontSize: '11px', fontFamily: MONO, letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: 12 }}>
              {active.kind} · {active.subtitle}
            </div>
            <h1 style={{ margin: 0, fontSize: '38px', fontWeight: 500, letterSpacing: '-0.02em', color: CREAM }}>
              {active.title}
            </h1>
            <div style={{ height: 1, background: 'rgba(223,195,148,0.22)', margin: '26px 0 32px' }} />
            {active.sections.map(([label, text]) => (
              <section key={label} style={{ marginBottom: 30 }}>
                <div style={{ color: AMBER, fontSize: '11px', fontFamily: MONO, letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 10 }}>
                  {label}
                </div>
                <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.85, color: 'rgba(238,230,216,0.88)' }}>
                  {text}
                </p>
              </section>
            ))}
            <button onClick={() => setActive(null)} style={{ ...navBtn, marginTop: 12 }}>
              ← All stories
            </button>
          </article>
        )}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick} style={{
      background: active ? '#000' : 'rgba(255,248,235,0.035)',
      border: `1px solid ${active ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.18)'}`,
      borderRadius: 8, padding: '7px 13px',
      color: active ? '#f2f2f2' : MUTED,
      cursor: 'pointer', fontSize: '12px', fontFamily: UI,
      transition: 'all 140ms', whiteSpace: 'nowrap',
    }}>{children}</button>
  );
}

const navBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  background: '#000',
  border: '1px solid rgba(255,255,255,0.18)',
  borderRadius: 8, padding: '8px 13px',
  color: '#e4e4e4', cursor: 'pointer', fontSize: '12px',
  fontFamily: UI, transition: 'all 140ms', whiteSpace: 'nowrap',
};
const inputStyle = {
  width: '100%', boxSizing: 'border-box',
  background: 'rgba(255,248,235,0.04)',
  border: '1px solid rgba(223,195,148,0.2)',
  borderRadius: 9, padding: '11px 14px',
  color: CREAM, fontSize: '14px', fontFamily: UI, outline: 'none',
  transition: 'border-color 160ms',
};
const cardStyle = {
  width: '100%', textAlign: 'left', fontFamily: UI,
  background: 'rgba(255,248,235,0.03)',
  border: '1px solid rgba(223,195,148,0.14)',
  borderRadius: 12, padding: '16px 18px',
  cursor: 'pointer', transition: 'background 140ms, border-color 140ms',
};

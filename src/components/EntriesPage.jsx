import { useState, useEffect, useRef } from 'react';

const SERIF = "'Iowan Old Style', 'Palatino Linotype', Georgia, serif";
const MONO  = "'Space Mono', monospace";
const AMBER = '#dfc394';
const CREAM = '#eee6d8';
const MUTED = '#a89f91';

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtLongDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
function monthKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}
function wordCount(text) {
  return (text || '').trim() ? (text || '').trim().split(/\s+/).length : 0;
}

export default function EntriesPage({ user, journal, onClose, location, observingTime }) {
  const { entries, syncing, add, edit, remove } = journal;
  const [view, setView]           = useState('list');
  const [activeEntry, setActive]  = useState(null);
  const [draft, setDraft]         = useState({ title: '', body: '', tags: '' });
  const [search, setSearch]       = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sort, setSort]           = useState('newest');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving]       = useState(false);
  const titleRef = useRef(null);

  useEffect(() => {
    const h = e => { if (e.key === 'Escape') { if (view !== 'list') setView('list'); else onClose(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [view, onClose]);

  useEffect(() => {
    if ((view === 'new' || view === 'edit') && titleRef.current) titleRef.current.focus();
  }, [view]);

  const allTags = [...new Set(entries.flatMap(e => e.tags || []))]
    .sort((a, b) => a.localeCompare(b));

  const words = entries.reduce((sum, e) => sum + wordCount(e.body), 0);
  const nights = new Set(entries.map(e => fmtDate(e.createdAt))).size;

  const filtered = entries
    .filter(e => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (e.title || '').toLowerCase().includes(q) ||
        (e.body || '').toLowerCase().includes(q) ||
        (e.tags || []).some(t => t.toLowerCase().includes(q)) ||
        (e.location || '').toLowerCase().includes(q);
      const matchesTag = !tagFilter || (e.tags || []).includes(tagFilter);
      return matchesSearch && matchesTag;
    })
    .sort((a, b) => {
      const diff = new Date(a.createdAt) - new Date(b.createdAt);
      return sort === 'newest' ? -diff : diff;
    });

  const groups = [];
  for (const e of filtered) {
    const key = monthKey(e.createdAt);
    let g = groups.find(x => x.key === key);
    if (!g) { g = { key, items: [] }; groups.push(g); }
    g.items.push(e);
  }

  const startNew = () => {
    setDraft({ title: '', body: '', tags: '' });
    setActive(null);
    setView('new');
  };
  const startEdit = () => {
    setDraft({
      title: activeEntry.title || '',
      body: activeEntry.body || '',
      tags: (activeEntry.tags || []).join(', '),
    });
    setView('edit');
  };
  const save = async () => {
    if (!draft.title.trim() && !draft.body.trim()) return;
    setSaving(true);
    const entry = {
      title: draft.title.trim() || 'Untitled observation',
      body: draft.body.trim(),
      tags: draft.tags.split(',').map(t => t.trim()).filter(Boolean),
    };
    if (view === 'edit') {
      const updated = await edit(activeEntry.id, entry);
      if (updated) setActive(updated);
    } else {
      entry.location = location?.name || null;
      entry.observingTime = observingTime?.toISOString() || null;
      const created = await add(entry);
      setActive(created);
    }
    setSaving(false);
    setConfirmDelete(false);
    setView('read');
  };
  const removeActive = async () => {
    await remove(activeEntry.id);
    setActive(null);
    setView('list');
  };
  const exportMarkdown = () => {
    const lines = ['# Orbit Hall — Field Journal', ''];
    const sorted = [...entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    for (const e of sorted) {
      lines.push(`## ${e.title}`, '');
      lines.push(`*${fmtLongDate(e.createdAt)}${e.location ? ` · ${e.location}` : ''}*`);
      if (e.tags?.length) lines.push('', `Tags: ${e.tags.map(t => `\`${t}\``).join(' ')}`);
      lines.push('', e.body || '_(no notes)_', '', '---', '');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbit-hall-journal-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
      fontFamily: 'Inter, system-ui, sans-serif',
      animation: 'entriesFade 220ms ease',
      overflowY: 'auto',
    }}>
      <style>{`@keyframes entriesFade{from{opacity:0}to{opacity:1}}`}</style>

      <div style={{ maxWidth: 860, margin: '0 auto', padding: '22px 24px 80px' }}>
        {/* Top nav */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 40 }}>
          <button onClick={onClose} style={navBtn}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9 2.5L4.5 7 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Back to sky
          </button>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ color: MUTED, fontSize: '11px', fontFamily: MONO }}>
              {syncing ? 'Syncing…' : user ? 'Synced to your account' : 'Saved on this device'}
            </span>
            <button onClick={startNew} style={amberBtn}>
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                <path d="M5.5 1v9M1 5.5h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
              </svg>
              New entry
            </button>
          </div>
        </div>

        {/* Hero */}
        <div style={{ marginBottom: 34 }}>
          <div style={{ color: AMBER, fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase', fontFamily: MONO }}>
            Observatory Notes
          </div>
          <h1 style={{ fontFamily: SERIF, fontSize: '38px', fontWeight: 500, margin: '10px 0 8px', letterSpacing: '0.01em' }}>
            Your Field Journal
          </h1>
          <p style={{ color: MUTED, fontSize: '14px', margin: 0, lineHeight: 1.6, fontFamily: SERIF, fontStyle: 'italic' }}>
            A quiet place to remember the nights you looked up.
          </p>
          <div style={{ display: 'flex', gap: 18, marginTop: 20, flexWrap: 'wrap', color: MUTED, fontSize: '12px' }}>
            <Stat value={entries.length} label={entries.length === 1 ? 'entry' : 'entries'} />
            <Stat value={nights} label={nights === 1 ? 'night logged' : 'nights logged'} />
            <Stat value={words.toLocaleString()} label="words written" />
          </div>
        </div>

        {/* ── Reading view ── */}
        {view === 'read' && activeEntry && (
          <div style={{ maxWidth: 680 }}>
            <button onClick={() => setView('list')} style={{ ...navBtn, marginBottom: 26 }}>
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M9 2.5L4.5 7 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              All entries
            </button>
            <div style={{ color: AMBER, fontSize: '12px', fontFamily: MONO, marginBottom: 10 }}>
              {fmtLongDate(activeEntry.createdAt)} · {fmtTime(activeEntry.createdAt)}
            </div>
            <h2 style={{ fontFamily: SERIF, fontSize: '32px', fontWeight: 500, margin: '0 0 16px', lineHeight: 1.25 }}>
              {activeEntry.title}
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
              {activeEntry.location && <Tag>{activeEntry.location}</Tag>}
              {(activeEntry.tags || []).map(t => <Tag key={t} onClick={() => { setTagFilter(t); setView('list'); }}>{t}</Tag>)}
              <span style={{ color: MUTED, fontSize: '11px', alignSelf: 'center', marginLeft: 4, fontFamily: MONO }}>
                {wordCount(activeEntry.body)} words
              </span>
            </div>
            <p style={{ fontFamily: SERIF, fontSize: '17px', lineHeight: 1.9, color: '#e6dfd2', whiteSpace: 'pre-wrap', margin: '0 0 36px' }}>
              {activeEntry.body || <span style={{ color: MUTED, fontStyle: 'italic' }}>No notes written.</span>}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 20, borderTop: '1px solid rgba(223,195,148,0.14)' }}>
              <button onClick={startEdit} style={navBtn}>Edit entry</button>
              {confirmDelete ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
                  <span style={{ color: '#d08070', fontSize: '12px' }}>Delete this entry?</span>
                  <button onClick={() => setConfirmDelete(false)} style={navBtn}>Cancel</button>
                  <button onClick={removeActive} style={{ ...navBtn, color: '#e08b7e', borderColor: 'rgba(200,110,100,0.35)' }}>Delete</button>
                </span>
              ) : (
                <button onClick={() => setConfirmDelete(true)} style={{ ...navBtn, marginLeft: 'auto', color: '#c87a70' }}>
                  Delete
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── New / Edit form ── */}
        {(view === 'new' || view === 'edit') && (
          <div style={{ maxWidth: 680 }}>
            <button onClick={() => setView(activeEntry ? 'read' : 'list')} style={{ ...navBtn, marginBottom: 24 }}>
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M9 2.5L4.5 7 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Cancel
            </button>
            <div style={{ color: AMBER, fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', fontFamily: MONO, marginBottom: 12 }}>
              {view === 'new' ? 'A new observation' : 'Edit observation'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <input ref={titleRef} placeholder="Give this night a title…" value={draft.title}
                onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} style={inputStyle} />
              {view === 'new' && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {location?.name && <Tag>{location.name}</Tag>}
                  {observingTime && <Tag>{fmtDate(observingTime.toISOString())} · {fmtTime(observingTime.toISOString())}</Tag>}
                </div>
              )}
              <textarea placeholder="What did you see tonight?&#10;The sky, the conditions, the people, the thoughts…"
                value={draft.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))}
                rows={12} style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.85, fontFamily: SERIF, fontSize: '15px' }} />
              <input placeholder="Tags: meteor, iss, deep-sky, planets…" value={draft.tags}
                onChange={e => setDraft(d => ({ ...d, tags: e.target.value }))}
                style={{ ...inputStyle, fontSize: '12px', fontFamily: MONO }} />
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button onClick={save} disabled={saving} style={amberBtn}>
                  {saving ? 'Saving…' : 'Save entry'}
                </button>
                <button onClick={() => setView(activeEntry ? 'read' : 'list')} style={navBtn}>Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* ── List view ── */}
        {view === 'list' && (
          <>
            {entries.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 28 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input placeholder="Search your notes…" value={search} onChange={e => setSearch(e.target.value)}
                    style={{ ...inputStyle, flex: '1 1 220px', width: 'auto', fontSize: '13px' }} />
                  <button onClick={() => setSort(s => s === 'newest' ? 'oldest' : 'newest')} style={navBtn} title="Toggle sort order">
                    {sort === 'newest' ? 'Newest first ↓' : 'Oldest first ↑'}
                  </button>
                  <button onClick={exportMarkdown} style={navBtn} title="Download all entries as Markdown">
                    Export .md
                  </button>
                </div>
                {allTags.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ color: MUTED, fontSize: '11px', marginRight: 2 }}>Filter:</span>
                    <Tag active={!tagFilter} onClick={() => setTagFilter('')}>All</Tag>
                    {allTags.map(t => (
                      <Tag key={t} active={tagFilter === t} onClick={() => setTagFilter(tagFilter === t ? '' : t)}>{t}</Tag>
                    ))}
                  </div>
                )}
              </div>
            )}

            {entries.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <EmptyMoon />
                <h3 style={{ fontFamily: SERIF, fontSize: '22px', fontWeight: 500, margin: '20px 0 8px' }}>
                  Your journal is waiting
                </h3>
                <p style={{ color: MUTED, fontSize: '13px', lineHeight: 1.7, maxWidth: 340, margin: '0 auto 22px' }}>
                  Every clear night is a story worth keeping. Start with one small note about what you saw.
                </p>
                <button onClick={startNew} style={amberBtn}>Write your first entry</button>
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '50px 20px', color: MUTED, fontSize: '13px' }}>
                No entries match your search or filter.
              </div>
            ) : (
              groups.map(g => (
                <div key={g.key} style={{ marginBottom: 34 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                    <span style={{ fontFamily: SERIF, fontSize: '15px', color: AMBER, whiteSpace: 'nowrap' }}>
                      {monthLabel(g.key)}
                    </span>
                    <span style={{ flex: 1, height: 1, background: 'rgba(223,195,148,0.16)' }} />
                    <span style={{ color: MUTED, fontSize: '11px', fontFamily: MONO }}>{g.items.length}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {g.items.map(e => (
                      <button key={e.id} onClick={() => { setActive(e); setConfirmDelete(false); setView('read'); }} style={cardStyle}
                        onMouseEnter={ev => { ev.currentTarget.style.background = 'rgba(223,195,148,0.075)'; ev.currentTarget.style.borderColor = 'rgba(223,195,148,0.30)'; }}
                        onMouseLeave={ev => { ev.currentTarget.style.background = 'rgba(255,248,235,0.03)'; ev.currentTarget.style.borderColor = 'rgba(223,195,148,0.14)'; }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                          <span style={{ color: AMBER, fontSize: '11px', fontFamily: MONO }}>{fmtDate(e.createdAt)}</span>
                          <span style={{ color: MUTED, fontSize: '11px', fontFamily: MONO }}>· {fmtTime(e.createdAt)}</span>
                          {e.location && <span style={{ color: MUTED, fontSize: '11px', marginLeft: 'auto' }}>📍 {e.location}</span>}
                        </div>
                        <div style={{ fontFamily: SERIF, fontSize: '19px', color: CREAM, marginBottom: 6, lineHeight: 1.35 }}>
                          {e.title}
                        </div>
                        <div style={{ color: MUTED, fontSize: '12.5px', lineHeight: 1.65, whiteSpace: 'pre-wrap',
                          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {e.body || <span style={{ fontStyle: 'italic' }}>No notes</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12 }}>
                          {(e.tags || []).slice(0, 4).map(t => <Tag key={t}>{t}</Tag>)}
                          <span style={{ color: MUTED, fontSize: '10px', fontFamily: MONO, marginLeft: 'auto' }}>
                            {wordCount(e.body)} words
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ value, label }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
      <strong style={{ color: CREAM, fontSize: '16px', fontFamily: SERIF, fontWeight: 500 }}>{value}</strong>
      {label}
    </span>
  );
}

function Tag({ children, active, onClick }) {
  const base = {
    display: 'inline-block', borderRadius: 5, padding: '3px 9px',
    fontSize: '10.5px', fontFamily: MONO,
    border: `1px solid ${active ? 'rgba(223,195,148,0.45)' : 'rgba(223,195,148,0.16)'}`,
    background: active ? 'rgba(223,195,148,0.16)' : 'rgba(255,248,235,0.035)',
    color: active ? '#f0d9ae' : MUTED,
  };
  if (onClick) return <button onClick={onClick} style={{ ...base, cursor: 'pointer' }}>{children}</button>;
  return <span style={base}>{children}</span>;
}

function EmptyMoon() {
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" fill="none" style={{ margin: '0 auto', display: 'block', opacity: 0.7 }}>
      <circle cx="38" cy="38" r="30" stroke={AMBER} strokeWidth="1.2" opacity="0.4"/>
      <path d="M44 14a24 24 0 1 0 0 48 28 28 0 0 1 0-48z" fill={AMBER} opacity="0.18"/>
      <path d="M44 14a24 24 0 1 0 0 48 28 28 0 0 1 0-48z" stroke={AMBER} strokeWidth="1.4"/>
      <circle cx="20" cy="22" r="1" fill={CREAM} opacity="0.8"/>
      <circle cx="60" cy="28" r="0.8" fill={CREAM} opacity="0.6"/>
      <circle cx="56" cy="56" r="1.1" fill={CREAM} opacity="0.7"/>
      <circle cx="18" cy="54" r="0.7" fill={CREAM} opacity="0.5"/>
    </svg>
  );
}

const inputStyle = {
  width: '100%', boxSizing: 'border-box',
  background: 'rgba(255,248,235,0.04)',
  border: '1px solid rgba(223,195,148,0.2)',
  borderRadius: 9, padding: '11px 14px',
  color: CREAM, fontSize: '14px', fontFamily: 'Inter, sans-serif', outline: 'none',
  transition: 'border-color 160ms',
};
const navBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  background: 'rgba(255,248,235,0.035)',
  border: '1px solid rgba(223,195,148,0.18)',
  borderRadius: 8, padding: '8px 13px',
  color: '#d8cfc0', cursor: 'pointer', fontSize: '12px',
  transition: 'all 140ms', whiteSpace: 'nowrap',
};
const amberBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
  background: 'rgba(223,195,148,0.16)',
  border: '1px solid rgba(223,195,148,0.42)',
  borderRadius: 8, padding: '9px 16px',
  color: '#f0d9ae', cursor: 'pointer', fontSize: '12.5px', fontWeight: 600,
  transition: 'all 140ms', whiteSpace: 'nowrap',
};
const cardStyle = {
  width: '100%', textAlign: 'left',
  background: 'rgba(255,248,235,0.03)',
  border: '1px solid rgba(223,195,148,0.14)',
  borderRadius: 12, padding: '16px 18px',
  cursor: 'pointer', transition: 'background 140ms, border-color 140ms',
};

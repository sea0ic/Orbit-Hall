import { useState, useEffect, useRef } from 'react';

export default function UserMenu({ user, onOpenProfile, onOpenEntries, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const h = e => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const k = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);

  const initial = user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || '?';

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        title="Account"
        style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'rgba(255,255,255,0.147)',
          border: `1px solid ${open ? 'rgba(255,255,255,0.421)' : 'rgba(255,255,255,0.232)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#e4e4e4', fontSize: '13px', fontWeight: 600,
          cursor: 'pointer', userSelect: 'none', transition: 'all 160ms',
        }}>
        {initial}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 40, right: 0, width: 248,
          background: 'rgba(16,16,16,0.96)',
          border: '1px solid rgba(255,255,255,0.189)',
          borderRadius: 12,
          backdropFilter: 'blur(22px) saturate(1.6)',
          boxShadow: '0 0 0 1px rgba(255,255,255,0.105), 0 0 32px rgba(255,255,255,0.084), 0 12px 48px rgba(16,16,16,0.75)',
          overflow: 'hidden', zIndex: 400,
          animation: 'menuIn 130ms ease',
        }}>
          <style>{`@keyframes menuIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}`}</style>

          {/* Identity */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.105)' }}>
            <div style={{ color: '#f0f0f0', fontSize: '13px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.name || 'User'}
            </div>
            <div style={{ color: '#828282', fontSize: '11px', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.email}
            </div>
          </div>

          {/* Items */}
          <MenuItem icon={<ProfileIcon/>} label="Profile & settings" onClick={() => { setOpen(false); onOpenProfile(); }} />
          <MenuItem icon={<EntriesIcon/>} label="My entries" onClick={() => { setOpen(false); onOpenEntries(); }} />

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.105)' }}>
            <MenuItem icon={<SignOutIcon/>} label="Sign out" danger onClick={() => { setOpen(false); onSignOut(); }} />
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, danger, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 14px', background: 'transparent', border: 'none',
        color: danger ? '#c87a70' : '#dedede', cursor: 'pointer',
        fontSize: '12.5px', textAlign: 'left', transition: 'background 100ms',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.063)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
    >
      {icon}
      {label}
    </button>
  );
}

const ProfileIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="5" r="3" stroke="currentColor" strokeWidth="1.3"/>
    <path d="M2.5 14c0-2.5 2.4-4 5.5-4s5.5 1.5 5.5 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
  </svg>
);

const EntriesIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
    <rect x="3" y="2" width="10" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
    <line x1="5.2" y1="2" x2="5.2" y2="14" stroke="currentColor" strokeWidth="1.3"/>
    <line x1="7" y1="5.5" x2="11" y2="5.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
    <line x1="7" y1="8" x2="11" y2="8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
    <line x1="7" y1="10.5" x2="9.5" y2="10.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
  </svg>
);

const SignOutIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
    <path d="M6 3H3.5v10H6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M6 8h7M10.5 5.5L13 8l-2.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

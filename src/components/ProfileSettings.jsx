import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function ProfileSettings({ user, onClose, onUpdated }) {
  const [name, setName]           = useState(user.name || '');
  const [password, setPassword]   = useState('');
  const [confirm, setConfirm]     = useState('');
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');
  const [saving, setSaving]       = useState(false);

  const handleSave = async () => {
    setError(''); setSuccess('');
    if (password || confirm) {
      if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
      if (password !== confirm) { setError('Passwords do not match.'); return; }
    }
    setSaving(true);
    try {
      const updates = {};
      if (name.trim() && name.trim() !== (user.name || '')) updates.data = { name: name.trim() };
      if (password) updates.password = password;
      if (Object.keys(updates).length > 0) {
        const { error } = await supabase.auth.updateUser(updates);
        if (error) throw error;
      }
      setSuccess('Profile updated.');
      if (Object.keys(updates).length > 0) onUpdated?.();
      setPassword(''); setConfirm('');
      setTimeout(onClose, 800);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 500,
        background: 'rgba(16,16,16,0.80)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        animation: 'fadeIn 140ms ease',
      }}
    >
      <div style={{
        width: '100%', maxWidth: 380,
        background: 'rgba(16,16,16,0.97)',
        border: '1px solid rgba(255,255,255,0.169)', borderRadius: 14,
        padding: 28,
        boxShadow: '0 24px 80px rgba(16,16,16,0.8)',
        animation: 'slideUp 160ms ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 22 }}>
          <div>
            <div style={{ color: '#f2f2f2', fontSize: '18px', fontWeight: 600 }}>Profile & settings</div>
            <div style={{ color: '#828282', fontSize: '12px', marginTop: 2 }}>Orbit Hall</div>
          </div>
          <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none',
            cursor: 'pointer', color: '#828282', padding: 4 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <Label>Display name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
          </div>

          <div>
            <Label>Email</Label>
            <Input value={user.email || ''} disabled />
            <div style={{ color: '#6f6f6f', fontSize: '11px', marginTop: 4 }}>
              To change your email, sign out and create a new account.
            </div>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.105)', paddingTop: 14 }}>
            <Label>Change password</Label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password (optional)" />
              <Input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm new password" />
            </div>
          </div>

          {error && (
            <div style={{ background: 'rgba(180,80,70,0.1)', border: '1px solid rgba(180,80,70,0.2)',
              borderRadius: 6, padding: '8px 12px', color: '#d08070', fontSize: '12px' }}>{error}</div>
          )}
          {success && (
            <div style={{ background: 'rgba(100,190,130,0.1)', border: '1px solid rgba(100,190,130,0.2)',
              borderRadius: 6, padding: '8px 12px', color: '#80c8a0', fontSize: '12px' }}>{success}</div>
          )}

          <button onClick={handleSave} disabled={saving} style={{
            padding: '10px 0', borderRadius: 8,
            background: saving ? 'rgba(255,255,255,0.084)' : 'rgba(255,255,255,0.158)',
            border: '1px solid rgba(255,255,255,0.263)',
            color: saving ? '#828282' : '#e4e4e4',
            fontSize: '13px', fontWeight: 600, cursor: saving ? 'default' : 'pointer',
            transition: 'all 160ms',
          }}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>

        <style>{`
          @keyframes fadeIn { from{opacity:0} to{opacity:1} }
          @keyframes slideUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
        `}</style>
      </div>
    </div>
  );
}

function Label({ children }) {
  return <label style={{ display: 'block', color: '#a6a6a6', fontSize: '11px',
    letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 5 }}>{children}</label>;
}

function Input({ value, onChange, placeholder, type, disabled }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      type={type || 'text'} value={value} onChange={onChange} placeholder={placeholder} disabled={disabled}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{
        width: '100%', background: disabled ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.054)',
        border: `1px solid ${focused ? 'rgba(255,255,255,0.316)' : 'rgba(255,255,255,0.147)'}`,
        borderRadius: 7, padding: '9px 12px',
        color: disabled ? '#828282' : '#f2f2f2', fontSize: '13px',
        fontFamily: 'Inter,sans-serif', outline: 'none', boxSizing: 'border-box',
        cursor: disabled ? 'not-allowed' : 'text',
        transition: 'border-color 160ms, box-shadow 160ms',
      }}
    />
  );
}

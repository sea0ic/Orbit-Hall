import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Auth modal — backed by Supabase Auth (email + password).
 * Sign-up stores the display name in user metadata; sign-in returns the
 * Supabase session. The app reads { name, email } from the session user.
 */

function toUser(sessionUser) {
  if (!sessionUser) return null;
  return {
    email: sessionUser.email || '',
    name: sessionUser.user_metadata?.name || sessionUser.email?.split('@')[0] || '',
  };
}

export function useAuth() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setUser(toUser(data.session?.user));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(toUser(session?.user));
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); };
  const refresh = async () => {
    const { data } = await supabase.auth.getSession();
    setUser(toUser(data.session?.user));
  };
  return { user, signOut, refresh };
}

export default function AuthModal({ onClose, onAuth }) {
  const [mode, setMode]       = useState('signin'); // 'signin' | 'signup'
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Close on escape
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const validate = () => {
    if (!email.trim() || !email.includes('@')) return 'Please enter a valid email.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (mode === 'signup' && !name.trim()) return 'Please enter your name.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    const err = validate(); if (err) { setError(err); return; }
    setLoading(true);

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          setSuccess(`Welcome, ${name.trim()}!`);
          setTimeout(() => { onAuth(toUser(data.session.user)); onClose(); }, 900);
        } else {
          setSuccess('Check your email to confirm your account, then sign in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setSuccess('Welcome back!');
        setTimeout(() => { onAuth(toUser(data.user)); onClose(); }, 700);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setLoading(false);
    }
  };

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position:'fixed', inset:0, zIndex:500,
        background:'rgba(16,16,16,0.80)',
        backdropFilter:'blur(6px)',
        display:'flex', alignItems:'center', justifyContent:'center',
        padding:16,
        animation:'fadeIn 140ms ease',
      }}
    >
      <div style={{
        width:'100%', maxWidth:380,
        background:'rgba(16,16,16,0.97)',
        border:'1px solid rgba(255,255,255,0.169)',
        borderRadius:14,
        padding:28,
        boxShadow:'0 24px 80px rgba(16,16,16,0.8)',
        animation:'slideUp 160ms ease',
      }}>
        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', marginBottom:22 }}>
          <div>
            <div style={{ color:'#f2f2f2', fontSize:'18px', fontWeight:600 }}>
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </div>
            <div style={{ color:'#828282', fontSize:'12px', marginTop:2 }}>Orbit Hall</div>
          </div>
          <button onClick={onClose} style={{ marginLeft:'auto', background:'none', border:'none',
            cursor:'pointer', color:'#828282', padding:4, transition:'color 120ms' }}
            onMouseEnter={e=>e.currentTarget.style.color='#bebebe'}
            onMouseLeave={e=>e.currentTarget.style.color='#828282'}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {mode === 'signup' && (
            <Field label="Name" type="text" value={name}
              onChange={e=>setName(e.target.value)} placeholder="Your name" autoFocus />
          )}
          <Field label="Email" type="email" value={email}
            onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"
            autoFocus={mode==='signin'} />
          <Field label="Password" type="password" value={password}
            onChange={e=>setPassword(e.target.value)} placeholder={mode==='signup'?'At least 6 characters':'Password'} />

          {error && (
            <div style={{ background:'rgba(180,80,70,0.1)', border:'1px solid rgba(180,80,70,0.2)',
              borderRadius:6, padding:'8px 12px', color:'#d08070', fontSize:'12px' }}>
              {error}
            </div>
          )}
          {success && (
            <div style={{ background:'rgba(100,190,130,0.1)', border:'1px solid rgba(100,190,130,0.2)',
              borderRadius:6, padding:'8px 12px', color:'#80c8a0', fontSize:'12px' }}>
              {success}
            </div>
          )}

          <button type="submit" disabled={loading} style={{
            marginTop:4, padding:'10px 0', borderRadius:8,
            background: loading ? 'rgba(255,255,255,0.084)' : 'rgba(255,255,255,0.158)',
            border:'1px solid rgba(255,255,255,0.263)',
            color: loading ? '#828282' : '#e4e4e4',
            fontSize:'13px', fontWeight:600, cursor: loading ? 'default' : 'pointer',
            transition:'all 160ms',
          }}>
            {loading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        {/* Toggle mode */}
        <div style={{ marginTop:18, textAlign:'center', color:'#828282', fontSize:'12px' }}>
          {mode === 'signin' ? (
            <>Don't have an account?{' '}
              <button onClick={()=>{ setMode('signup'); setError(''); }}
                style={{ background:'none', border:'none', color:'#bebebe', cursor:'pointer',
                  fontSize:'12px', textDecoration:'underline', padding:0 }}>
                Sign up
              </button>
            </>
          ) : (
            <>Already have an account?{' '}
              <button onClick={()=>{ setMode('signin'); setError(''); }}
                style={{ background:'none', border:'none', color:'#bebebe', cursor:'pointer',
                  fontSize:'12px', textDecoration:'underline', padding:0 }}>
                Sign in
              </button>
            </>
          )}
        </div>

        {mode === 'signin' && (
          <div style={{ marginTop:10, textAlign:'center', color:'#7d7d7d', fontSize:'11px', lineHeight:1.5 }}>
            Your account syncs across devices.<br/>
            Powered by Supabase.
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        @keyframes slideUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
      `}</style>
    </div>
  );
}

function Field({ label, type, value, onChange, placeholder, autoFocus }) {
  const [focused, setFocused] = useState(false);
  return (
    <div>
      <label style={{ display:'block', color:'#a6a6a6', fontSize:'11px',
        letterSpacing:'0.06em', textTransform:'uppercase', marginBottom:5 }}>
        {label}
      </label>
      <input
        type={type} value={value} onChange={onChange}
        placeholder={placeholder} autoFocus={autoFocus}
        onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
        style={{
          width:'100%', background:'rgba(255,255,255,0.054)',
          border:`1px solid ${focused?'rgba(255,255,255,0.316)':'rgba(255,255,255,0.147)'}`,
          borderRadius:7, padding:'9px 12px',
          color:'#f2f2f2', fontSize:'13px', fontFamily:'Inter,sans-serif',
          outline:'none', boxSizing:'border-box',
          boxShadow: focused ? '0 0 0 3px rgba(255,255,255,0.074)' : 'none',
          transition:'border-color 160ms, box-shadow 160ms',
        }}
      />
    </div>
  );
}

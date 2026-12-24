import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { toUser } from '../utils/useAuth';

/**
 * Auth modal — backed by Supabase Auth (email + password).
 * Modes: 'signin' | 'signup' | 'forgot' | 'reset'.
 *  - signin/signup: standard email + password.
 *  - forgot: send a password-reset link to the email address.
 *  - reset: set a new password after following the reset link (PASSWORD_RECOVERY).
 */

const REDIRECT_TO = typeof window !== 'undefined'
  ? window.location.origin + window.location.pathname
  : '/';

const TITLES = {
  signin: 'Sign in',
  signup: 'Create account',
  forgot: 'Reset password',
  reset: 'Set new password',
};

export default function AuthModal({ onClose, onAuth, initialMode = 'signin' }) {
  const [mode, setMode]       = useState(initialMode);
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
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
    if (mode !== 'reset' && (!email.trim() || !email.includes('@'))) return 'Please enter a valid email.';
    if (mode === 'forgot') return null;
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (mode === 'signup' && !name.trim()) return 'Please enter your name.';
    if (mode === 'reset' && password !== confirm) return 'Passwords do not match.';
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
      } else if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setSuccess('Welcome back!');
        setTimeout(() => { onAuth(toUser(data.user)); onClose(); }, 700);
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: REDIRECT_TO,
        });
        if (error) throw error;
        setSuccess('If that email is registered, a reset link is on its way.');
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setSuccess('Password updated. You are signed in.');
        setTimeout(() => { onAuth(); onClose(); }, 900);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setLoading(false);
    }
  };

  const switchMode = next => { setMode(next); setError(''); setSuccess(''); setPassword(''); setConfirm(''); };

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
              {TITLES[mode]}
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
          {mode !== 'reset' && (
            <Field label="Email" type="email" value={email}
              onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"
              autoFocus={mode==='signin' || mode==='forgot'} />
          )}
          {(mode === 'signin' || mode === 'signup') && (
            <Field label="Password" type="password" value={password}
              onChange={e=>setPassword(e.target.value)} placeholder={mode==='signup'?'At least 6 characters':'Password'} />
          )}
          {mode === 'reset' && (
            <>
              <Field label="New password" type="password" value={password}
                onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" autoFocus />
              <Field label="Confirm password" type="password" value={confirm}
                onChange={e=>setConfirm(e.target.value)} placeholder="Repeat your new password" />
            </>
          )}

          {mode === 'forgot' && (
            <div style={{ color:'#828282', fontSize:'12px', lineHeight:1.6 }}>
              Enter the email you signed up with and we'll send you a link to choose a new password.
            </div>
          )}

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
            {loading ? 'Please wait…'
              : mode === 'signin' ? 'Sign in'
              : mode === 'signup' ? 'Create account'
              : mode === 'forgot' ? 'Send reset link'
              : 'Update password'}
          </button>
        </form>

        {/* Mode switching */}
        <div style={{ marginTop:18, textAlign:'center', color:'#828282', fontSize:'12px' }}>
          {mode === 'signin' && (
            <>
              Don't have an account?{' '}
              <LinkBtn onClick={()=>switchMode('signup')}>Sign up</LinkBtn>
              <div style={{ marginTop:8 }}>
                <LinkBtn onClick={()=>switchMode('forgot')}>Forgot password?</LinkBtn>
              </div>
            </>
          )}
          {mode === 'signup' && (
            <>Already have an account?{' '}
              <LinkBtn onClick={()=>switchMode('signin')}>Sign in</LinkBtn></>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <><LinkBtn onClick={()=>switchMode('signin')}>Back to sign in</LinkBtn></>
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

function LinkBtn({ onClick, children }) {
  return (
    <button onClick={onClick} style={{ background:'none', border:'none', color:'#bebebe',
      cursor:'pointer', fontSize:'12px', textDecoration:'underline', padding:0 }}>
      {children}
    </button>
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

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function toUser(sessionUser) {
  if (!sessionUser) return null;
  return {
    id: sessionUser.id || '',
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

export { toUser };

'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { api } from './api';
import { supabase, isDemo } from './supabase';

// Load something async. Returns { data, loading, error, reload }.
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const reload = useCallback(async () => {
    try {
      const data = await fnRef.current();
      setState({ data, loading: false, error: '' });
    } catch (e) {
      setState({ data: null, loading: false, error: e.message || 'Something went wrong.' });
    }
  }, []);
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, deps);
  return { ...state, reload };
}

// The signed-in person (or null). Updates when they log in or out.
export function useMe() {
  const [state, setState] = useState({ loading: true, me: null });
  const reload = useCallback(async () => {
    try { setState({ loading: false, me: await api.getMe() }); }
    catch (e) { setState({ loading: false, me: null }); }
  }, []);
  useEffect(() => {
    reload();
    if (!isDemo) {
      const { data } = supabase.auth.onAuthStateChange(() => reload());
      return () => data.subscription.unsubscribe();
    }
    window.addEventListener('carbook-auth', reload);
    return () => window.removeEventListener('carbook-auth', reload);
  }, [reload]);
  return { ...state, reload };
}

export function announceAuthChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('carbook-auth'));
}

// Send people to the login page when they are not signed in or have the wrong role.
export function useRequire(roles) {
  const { loading, me } = useMe();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=' + encodeURIComponent(path));
  }, [loading, me, router, path]);
  const allowed = !!me && (!roles || roles.includes(me.role));
  return { loading: loading || !me, me, allowed };
}

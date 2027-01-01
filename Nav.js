'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Logo from './Logo';
import { useMe, announceAuthChange } from '@/lib/hooks';
import { api } from '@/lib/api';
import { isDemo } from '@/lib/supabase';

export default function Nav() {
  const { me, loading } = useMe();
  const router = useRouter();
  async function out() { await api.signOut(); announceAuthChange(); router.push('/'); }
  const home = me && me.role === 'dealer' ? '/dealer' : me && me.role === 'admin' ? '/admin' : '/dashboard';
  return (
    <>
      {isDemo && <div className="note" style={{ margin: 0, borderRadius: 0, textAlign: 'center' }}>Demo mode: data stays in this browser. Login code is always 123456.</div>}
      <nav className="nav"><div className="wrap">
        <Link href="/" className="logo"><Logo /><span>CarBook<span style={{ color: "#F5A524" }}>.club</span></span></Link>
        <div className="nav-links">
          <Link href="/groups" className="hide-s">Groups</Link>
          {!loading && me && <Link href={home}>{me.role === 'buyer' ? 'My group' : 'Dashboard'}</Link>}
          {!loading && (me ? <a href="#" onClick={(e) => { e.preventDefault(); out(); }}>Log out</a> : <Link href="/login" className="btn sm">Log in</Link>)}
        </div>
      </div></nav>
    </>
  );
}

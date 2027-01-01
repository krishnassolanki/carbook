'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAsync, useRequire } from '@/lib/hooks';
import { money, statusLabel } from '@/lib/format';
import { Loading, ErrorBox } from '@/components/Bits';

export default function Admin() {
  const { loading: al, me, allowed } = useRequire(['admin']);
  const { data, loading, error, reload } = useAsync(async () => {
    const stats = await api.getGroupStats();
    const quotes = {};
    for (const g of stats) if (g.status === 'quoting' || g.status === 'deal') quotes[g.id] = await api.getQuotes(g.id);
    return { stats, quotes };
  }, [me && me.id]);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  if (al || loading) return <Loading />;
  if (!allowed) return <div className="wrap narrow" style={{ padding: 40 }}><h2>Admin area</h2><p className="muted">This page is for the CarBook team. <Link href="/">Go home</Link></p></div>;

  async function run(fn) { setErr(''); try { await fn(); await reload(); } catch (e) { setErr(e.message); } }
  const { stats, quotes } = data;
  return (
    <div className="wrap" style={{ padding: '32px 16px' }}>
      <h2>Groups</h2>
      <ErrorBox text={error || err} />
      <div className="tablewrap"><table>
        <thead><tr><th>City</th><th>Brand</th><th>Buyers</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          {stats.map((g) => (
            <tr key={g.id}>
              <td>{g.city}</td><td>{g.brand}</td><td>{g.count}/{g.target}</td><td>{statusLabel(g)}</td>
              <td>
                {g.status === 'full' && <button className="btn sm" onClick={() => run(() => api.startQuoting(g.id))}>Start quotes</button>}
                {(g.status === 'quoting' || g.status === 'deal') && <button className="btn ghost sm" onClick={() => setOpen(open === g.id ? null : g.id)}>{open === g.id ? 'Hide' : 'View quotes'}</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {open && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Quotes</h3>
          {(quotes[open] || []).length === 0 && <p className="muted">No quotes yet.</p>}
          {(quotes[open] || []).map((q) => (
            <div className="row between" key={q.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{q.dealer} · {money(q.discount)} off{q.freebies ? ' · ' + q.freebies : ''}</span>
              {q.status === 'selected' ? <span className="pill">Selected</span> : stats.find((g) => g.id === open).status === 'quoting' && <button className="btn sm" onClick={() => run(() => api.selectQuote(q.id))}>Select winner</button>}
            </div>
          ))}
        </div>
      )}
      <p className="muted small" style={{ marginTop: 20 }}>Dealer approval and admin roles are set in Supabase. See the README.</p>
    </div>
  );
}

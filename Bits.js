import { statusLabel } from '@/lib/format';
export function Seats({ count, target }) {
  return <div className="dots" aria-label={count + ' of ' + target + ' seats filled'}>{Array.from({ length: target }, (_, i) => <span key={i} className={'dot' + (i < count ? ' on' : '')} />)}</div>;
}
export function Bar({ value, max }) {
  return <div className="bar"><i style={{ width: Math.min(100, (value / (max || 1)) * 100) + '%' }} /></div>;
}
export function Status({ g }) {
  const cls = g.status === 'deal' ? '' : !g.live ? 'amber' : g.status === 'open' ? 'amber' : '';
  return <span className={'pill ' + cls}>{statusLabel(g)}</span>;
}
export function Mix({ mix }) {
  const max = Math.max(1, ...mix.map((m) => m.count));
  return <div>{mix.map((m) => <div className="mixrow" key={m.modelId}><span>{m.model}</span><Bar value={m.count} max={max} /><span>{m.count}</span></div>)}</div>;
}
export function Loading() { return <div className="wrap" style={{ padding: 40 }}><p className="muted">Loading…</p></div>; }
export function ErrorBox({ text }) { return text ? <div className="err">{text}</div> : null; }

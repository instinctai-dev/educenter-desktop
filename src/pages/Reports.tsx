import { useEffect, useState } from 'react';
import { useI18n, type Key } from '../i18n';
import { edu, fmtMoney0, ymd, useSettings } from '../lib/edu';
import { BarChart, Badge, DonutChart, ExportButton, StatCard } from '../ui';
import { BookOpen, Receipt, Users, Wallet } from 'lucide-react';

interface Rep {
  totals: { revenue: number; payments: number; students: number; enrollments: number };
  revenueByMonth: { m: string; v: number; n: number }[];
  revenueByMethod: { method: string; v: number }[];
  byCourse: { name: string; fee: number; students: number; revenue: number; avg_pct: number | null }[];
  studentsByStatus: { status: string; n: number }[];
  dist: { label: string; n: number }[];
  debtors: { id: number; name: string; fees: number; paid: number; balance: number }[];
}

export default function Reports() {
  const { t, locale } = useI18n();
  const { currency } = useSettings();
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [to, setTo] = useState(ymd());
  const [r, setR] = useState<Rep | null>(null);
  useEffect(() => { void edu<Rep>('reports.summary', { from, to }).then(setR); }, [from, to]);
  const m = (n: number) => fmtMoney0(n, locale, currency);
  if (!r) return <div className="empty">{t('common.loading')}</div>;
  const monthLabel = (s: string) => new Date(`${s}-01T00:00:00`).toLocaleDateString(locale, { month: 'short' });
  return (
    <>
      <div className="page-head">
        <h1>{t('reports.title')}</h1>
        <div className="toolbar">
          <label className="hint">{t('common.from')} <input className="input" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} style={{ width: 'auto' }} /></label>
          <label className="hint">{t('common.to')} <input className="input" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} style={{ width: 'auto' }} /></label>
        </div>
      </div>
      <div className="stats">
        <StatCard label={t('reports.revenue')} value={m(r.totals.revenue)} icon={<Wallet size={22} />} tone="success" />
        <StatCard label={t('reports.paymentsCount')} value={r.totals.payments} icon={<Receipt size={22} />} />
        <StatCard label={t('nav.students')} value={r.totals.students} icon={<Users size={22} />} tone="warning" />
        <StatCard label={t('reports.enrollments')} value={r.totals.enrollments} icon={<BookOpen size={22} />} tone="danger" />
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h3>{t('reports.byMonth')}</h3>
            <ExportButton getData={() => ({ title: t('reports.byMonth'), columns: [{ key: 'm', label: t('common.date') }, { key: 'n', label: t('reports.paymentsCount') }, { key: 'v', label: t('reports.revenue') }], rows: r.revenueByMonth })} /></div>
          {r.revenueByMonth.length ? <BarChart data={r.revenueByMonth.map((x) => ({ label: monthLabel(x.m), value: Math.round(x.v) }))} /> : <div className="empty">{t('common.noData')}</div>}
        </div>
        <div className="card">
          <div className="card-head"><h3>{t('reports.byMethod')}</h3></div>
          <DonutChart data={r.revenueByMethod.map((x) => ({ label: t(`method.${x.method}` as Key), value: Math.round(x.v) }))} />
        </div>
        <div className="card">
          <div className="card-head"><h3>{t('reports.gradeDist')}</h3></div>
          <BarChart data={r.dist.map((d) => ({ label: d.label, value: d.n }))} />
        </div>
        <div className="card">
          <div className="card-head"><h3>{t('reports.studentStatus')}</h3></div>
          <DonutChart data={r.studentsByStatus.map((x) => ({ label: t(`status.${x.status}` as Key), value: x.n }))} />
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h3>{t('reports.byCourse')}</h3>
          <ExportButton getData={() => ({ title: t('reports.byCourse'), columns: [{ key: 'name', label: t('common.course') }, { key: 'fee', label: t('courses.fee') }, { key: 'students', label: t('nav.students') }, { key: 'revenue', label: t('reports.revenue') }, { key: 'avg_pct', label: t('reports.avgScore') }], rows: r.byCourse.map((c) => ({ ...c, avg_pct: c.avg_pct === null ? '' : Math.round(c.avg_pct) })) })} /></div>
        <div className="table-wrap"><table className="table"><thead><tr><th>{t('common.course')}</th><th>{t('courses.fee')}</th><th>{t('nav.students')}</th><th>{t('reports.revenue')}</th><th>{t('reports.avgScore')}</th></tr></thead>
          <tbody>{r.byCourse.map((c) => <tr key={c.name}><td>{c.name}</td><td>{m(c.fee)}</td><td>{c.students}</td><td>{m(c.revenue)}</td><td>{c.avg_pct === null ? '-' : <Badge tone={c.avg_pct >= 70 ? 'success' : 'warning'}>{Math.round(c.avg_pct)}%</Badge>}</td></tr>)}</tbody></table></div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h3>{t('reports.debtors')}</h3>
          <ExportButton getData={() => ({ title: t('reports.debtors'), columns: [{ key: 'name', label: t('common.name') }, { key: 'fees', label: t('reports.fees') }, { key: 'paid', label: t('reports.paid') }, { key: 'balance', label: t('reports.balance') }], rows: r.debtors })} /></div>
        <div className="table-wrap"><table className="table"><thead><tr><th>{t('common.name')}</th><th>{t('reports.fees')}</th><th>{t('reports.paid')}</th><th>{t('reports.balance')}</th></tr></thead>
          <tbody>{r.debtors.map((d) => <tr key={d.id}><td>{d.name}</td><td>{m(d.fees)}</td><td>{m(d.paid)}</td><td><b style={{ color: 'var(--danger)' }}>{m(d.balance)}</b></td></tr>)}</tbody></table></div>
      </div>
    </>
  );
}

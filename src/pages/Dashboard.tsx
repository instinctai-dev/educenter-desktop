import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BookOpen, CalendarDays, ChevronRight, ClipboardList, CreditCard, GraduationCap, LineChart as LineIcon, MonitorPlay, ShieldCheck, UserPlus, Users, UserSquare, BookPlus, Quote, Sparkles } from 'lucide-react';
import { useI18n, type Key } from '../i18n';
import { edu, fmtD } from '../lib/edu';
import { useAuth } from '../lib/auth';
import { Avatar, Badge, CourseIcon } from '../ui';
import banner from '../assets/banner.jpg';
import capImg from '../assets/cap.jpg';

interface Dash {
  kpis: { students: number; studentsChange: number; courses: number; coursesChange: number; teachers: number; teachersChange: number; todayClasses: number; todayChange: number };
  year: number; thisYear: number[]; lastYear: number[]; month: number;
  popular: { id: number; name: string; icon: string; color: string; students: number; pct: number }[];
  recent: { id: number; name: string; status: string; joined: string; course: string | null }[];
  today: { id: number; course_name: string; start_time: string; end_time: string; room: string; state: string }[];
}

const niceMax = (v: number) => { const steps = [10, 20, 50, 100, 200, 250, 300, 400, 500, 1000, 2000, 5000]; return steps.find((s) => s >= v) ?? Math.ceil(v / 1000) * 1000; };

function Change({ v, label }: { v: number; label: string }) {
  return <div className={`kpi-change ${v < 0 ? 'neg' : v === 0 ? 'zero' : ''}`}><b>{v < 0 ? '↓' : v === 0 ? '→' : '↑'} {Math.abs(v)}%</b> <span>{label}</span></div>;
}

function EnrollmentChart({ d }: { d: Dash }) {
  const { locale, t } = useI18n();
  const W = 440, H = 236, L = 34, R = 10, T = 12, B = 26;
  const n = d.month + 1;
  const max = niceMax(Math.max(...d.thisYear.slice(0, n), ...d.lastYear.slice(0, n), 1));
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const line = (s: number[]) => s.slice(0, n).map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = (s: number[]) => `${line(s)} L${x(n - 1)},${H - B} L${x(0)},${H - B} Z`;
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((max * i) / 4));
  const mname = (i: number) => new Date(2024, i, 1).toLocaleDateString(locale, { month: 'short' });
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('dash.enrollment')}>
      {ticks.map((tk) => <g key={tk}><line x1={L} x2={W - R} y1={y(tk)} y2={y(tk)} stroke="var(--border)" strokeDasharray={tk === 0 ? '' : '3 3'} /><text x={L - 6} y={y(tk) + 4} textAnchor="end">{tk}</text></g>)}
      <path d={area(d.lastYear)} fill="#dbe7fb" opacity=".45" />
      <path d={line(d.lastYear)} fill="none" stroke="#c3d5f5" strokeWidth="2" strokeLinejoin="round" />
      <path d={area(d.thisYear)} fill="#2f7bf5" opacity=".14" />
      <path d={line(d.thisYear)} fill="none" stroke="#2f7bf5" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {d.thisYear.slice(0, n).map((v, i) => i === n - 1 && <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="#fff" stroke="#2f7bf5" strokeWidth="2.5" />)}
      {Array.from({ length: n }, (_, i) => <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{mname(i)}</text>)}
    </svg>
  );
}

export default function Dashboard() {
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const { hasRole } = useAuth();
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => {
    const load = () => void edu<Dash>('dashboard').then(setD);
    load();
    window.addEventListener('edu:changed', load);
    const h = setInterval(load, 60000);
    return () => { window.removeEventListener('edu:changed', load); clearInterval(h); };
  }, []);
  if (!d) return <div className="empty">{t('common.loading')}</div>;
  const k = d.kpis;
  const can = hasRole('admin', 'manager');
  const qa = [
    { label: t('qa.addStudent'), icon: UserPlus, tone: 'blue', to: '/students?new=1', write: true },
    { label: t('qa.addCourse'), icon: BookPlus, tone: 'green', to: '/courses?new=1', write: true },
    { label: t('qa.addTeacher'), icon: UserSquare, tone: 'purple', to: '/teachers?new=1', write: true },
    { label: t('qa.createExam'), icon: ClipboardList, tone: 'orange', to: '/exams?new=1', write: true },
    { label: t('qa.recordPayment'), icon: CreditCard, tone: 'pink', to: '/payments?new=1', write: true },
    { label: t('qa.viewReports'), icon: LineIcon, tone: 'teal', to: '/reports', write: false },
  ];
  return (
    <div className="dash">
      <div className="dash-main">
        <section className="banner" style={{ backgroundImage: `url(${banner})` }}>
          <div className="banner-text">
            <div className="banner-welcome">{t('dash.welcome')}</div>
            <div className="banner-title">Edu<span>Center</span><Sparkles size={22} className="spark" /></div>
            <div className="banner-sub">{t('dash.banner')}</div>
            <button className="btn primary" onClick={() => nav('/courses')}>{t('dash.explore')} →</button>
          </div>
          <div className="banner-board"><GraduationCap size={34} strokeWidth={1.4} /><span>{t('dash.board')}</span></div>
        </section>

        <div className="kpis">
          <div className="kpi blue"><span className="kpi-ico"><Users size={26} /></span><div><div className="kpi-label">{t('dash.totalStudents')}</div><div className="kpi-value">{k.students}</div><Change v={k.studentsChange} label={t('dash.vsMonth')} /></div></div>
          <div className="kpi green"><span className="kpi-ico"><BookOpen size={26} /></span><div><div className="kpi-label">{t('dash.totalCourses')}</div><div className="kpi-value">{k.courses}</div><Change v={k.coursesChange} label={t('dash.vsMonth')} /></div></div>
          <div className="kpi purple"><span className="kpi-ico"><UserSquare size={26} /></span><div><div className="kpi-label">{t('dash.teachers')}</div><div className="kpi-value">{k.teachers}</div><Change v={k.teachersChange} label={t('dash.vsMonth')} /></div></div>
          <div className="kpi pink"><span className="kpi-ico"><CalendarDays size={26} /></span><div><div className="kpi-label">{t('dash.todayClasses')}</div><div className="kpi-value">{k.todayClasses}</div><Change v={k.todayChange} label={t('dash.vsYesterday')} /></div></div>
        </div>

        <div className="dash-row">
          <section className="panel chart-panel">
            <div className="panel-head"><h3>{t('dash.enrollment')}</h3>
              <span className="legend-inline"><i style={{ background: '#2f7bf5' }} />{t('dash.thisYear')}<i style={{ background: '#c3d5f5' }} />{t('dash.lastYear')}</span></div>
            <EnrollmentChart d={d} />
          </section>
          <section className="panel">
            <div className="panel-head"><h3>{t('dash.popular')}</h3><button className="link" onClick={() => nav('/courses')}>{t('common.viewAll')} →</button></div>
            {d.popular.map((c) => (
              <button key={c.id} className="pop-row" onClick={() => nav(`/courses?q=${encodeURIComponent(c.name)}`)}>
                <CourseIcon icon={c.icon} color={c.color} size={36} />
                <span className="pop-name"><b>{c.name}</b><small>{c.students} {t('common.students')}</small></span>
                <span className="pop-bar"><i style={{ width: `${c.pct}%` }} /></span>
                <span className="pop-pct">{c.pct}%</span><ChevronRight size={14} />
              </button>
            ))}
          </section>
        </div>

        <div className="dash-row bottom">
          <section className="panel">
            <div className="panel-head"><h3>{t('dash.recent')}</h3><button className="link" onClick={() => nav('/students')}>{t('common.viewAll')} →</button></div>
            <table className="mini-table">
              <thead><tr><th>#</th><th>{t('common.name')}</th><th>{t('common.course')}</th><th>{t('common.status')}</th><th>{t('students.joined')}</th></tr></thead>
              <tbody>{d.recent.map((s, i) => (
                <tr key={s.id} onClick={() => nav(`/students?q=${encodeURIComponent(s.name)}`)}>
                  <td>{i + 1}</td><td><span className="row-gap"><Avatar name={s.name} size={22} />{s.name}</span></td><td>{s.course ?? '-'}</td>
                  <td><Badge tone={s.status === 'Active' ? 'success' : s.status === 'Pending' ? 'warning' : 'neutral'}>{t(`status.${s.status}` as Key)}</Badge></td><td>{fmtD(s.joined, locale)}</td>
                </tr>))}</tbody>
            </table>
          </section>
          <section className="invest" style={{ backgroundImage: `linear-gradient(90deg, #0c2a5c 35%, rgba(12,42,92,.55)), url(${capImg})` }}>
            <h3>{t('dash.invest')}</h3>
            <p>{t('dash.investText')}</p>
            <button className="btn primary" onClick={() => nav('/courses')}>{t('dash.browse')} →</button>
            <div className="invest-feats"><span><Award size={16} />{t('dash.experts')}</span><span><MonitorPlay size={16} />{t('dash.flexible')}</span><span><ShieldCheck size={16} />{t('dash.certificate')}</span></div>
          </section>
        </div>
      </div>

      <aside className="dash-side">
        <section className="panel">
          <div className="panel-head"><h3><CalendarDays size={18} /> {t('dash.todaySchedule')}</h3>
            <button className="link" onClick={() => nav('/schedule')}>{new Date().toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} ›</button></div>
          {d.today.length === 0 && <div className="hint" style={{ padding: 12 }}>{t('dash.noClasses')}</div>}
          {d.today.map((c) => (
            <div key={c.id} className="sched-row">
              <span className="sched-time">{c.start_time} - {c.end_time}</span>
              <span className="sched-name"><b>{c.course_name}</b><small>{t('classes.room')} {c.room}</small></span>
              <span className={`state ${c.state}`}>{t(`state.${c.state}` as Key)}</span>
            </div>
          ))}
        </section>
        <section className="panel">
          <div className="panel-head"><h3><Sparkles size={18} /> {t('dash.quickActions')}</h3></div>
          <div className="qa-grid">
            {qa.filter((a) => !a.write || can).map((a) => <button key={a.to} className={`qa ${a.tone}`} onClick={() => nav(a.to)}><a.icon size={22} />{a.label}</button>)}
          </div>
        </section>
        <section className="quote">
          <Quote size={22} />
          <p>{t('dash.quote')}</p>
          <small>— {t('dash.quoteBy')}</small>
        </section>
      </aside>
    </div>
  );
}

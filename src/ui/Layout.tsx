import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, CalendarDays, CalendarRange, ChevronDown, ClipboardList, CreditCard, GraduationCap, Home, LineChart, Mail, Search, Settings as Cog, ShieldCheck, UserSquare, Users, BarChart3, type LucideIcon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { TextInput } from './Form';
import { call } from '../lib/api';
import { edu, fmtD, type Payment } from '../lib/edu';
import capImg from '../assets/cap.jpg';

export interface NavItem { to: string; label: Key; icon: LucideIcon; roles?: ('admin' | 'manager' | 'user')[] }

export const NAV: NavItem[] = [
  { to: '/', label: 'nav.dashboard', icon: Home },
  { to: '/students', label: 'nav.students', icon: Users },
  { to: '/courses', label: 'nav.courses', icon: BookOpen },
  { to: '/classes', label: 'nav.classes', icon: CalendarDays },
  { to: '/teachers', label: 'nav.teachers', icon: UserSquare },
  { to: '/schedule', label: 'nav.schedule', icon: CalendarRange },
  { to: '/exams', label: 'nav.exams', icon: ClipboardList },
  { to: '/grades', label: 'nav.grades', icon: BarChart3 },
  { to: '/payments', label: 'nav.payments', icon: CreditCard },
  { to: '/reports', label: 'nav.reports', icon: LineChart },
  { to: '/settings', label: 'nav.settings', icon: Cog },
  { to: '/users', label: 'nav.users', icon: ShieldCheck, roles: ['admin'] }
];

function useOutside(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cb(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  });
  return ref;
}

export function Sidebar() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const [version, setVersion] = useState('');
  useEffect(() => { void call<{ version: string }>('app:info').then((r) => setVersion(r.version)); }, []);
  return (
    <aside className="sidebar">
      <div className="brand">
        <GraduationCap size={40} strokeWidth={1.6} className="brand-cap" />
        <div><div className="brand-name">Edu<b>Center</b></div><div className="brand-tag">{t('app.tagline')}</div></div>
      </div>
      <nav className="nav">
        {NAV.filter((n) => !n.roles || hasRole(...n.roles)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <n.icon size={19} strokeWidth={1.8} /><span>{t(n.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-promo">
        <div className="promo-title">{t('nav.promoTitle')}</div>
        <img src={capImg} alt="" className="promo-img" />
        <button className="btn primary sm" onClick={() => nav('/courses')}>{t('nav.viewCourses')} →</button>
      </div>
      <div className="side-version">EduCenter v{version}</div>
    </aside>
  );
}

export function ChangePasswordModal({ onClose, forced }: { onClose: () => void; forced?: boolean }) {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const toast = useToast();
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const save = async () => {
    try { await call('auth:changePassword', { oldPassword, newPassword }); await refresh(); toast.push(t('common.saved'), 'success'); onClose(); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={t('auth.changeTitle')} onClose={forced ? () => undefined : onClose}
      footer={<>{!forced && <button className="btn" onClick={onClose}>{t('common.cancel')}</button>}<button className="btn primary" onClick={save}>{t('common.save')}</button></>}>
      {forced && <p className="hint">{t('auth.mustChange')}</p>}
      <TextInput label={t('auth.old')} type="password" value={oldPassword} onChange={(e) => setOld(e.target.value)} autoFocus />
      <TextInput label={t('auth.new')} type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} />
    </Modal>
  );
}

interface Hit { id: number; name: string; sub: string | number | null; page: string; kind: string }
interface Note { type: string; text: string; page: string }

export function Topbar() {
  const { t, locale } = useI18n();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [bell, setBell] = useState(false);
  const [mail, setMail] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pw, setPw] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [recent, setRecent] = useState<Payment[]>([]);
  const bellRef = useOutside(() => setBell(false));
  const mailRef = useOutside(() => setMail(false));
  const menuRef = useOutside(() => setMenu(false));
  const searchRef = useOutside(() => setHits(null));

  useEffect(() => {
    const load = () => {
      void edu<Note[]>('notifications').then(setNotes).catch(() => undefined);
      void edu<Payment[]>('payments.list', {}).then((r) => setRecent(r.slice(0, 6))).catch(() => undefined);
    };
    load();
    const h = setInterval(load, 30000);
    window.addEventListener('edu:changed', load);
    return () => { clearInterval(h); window.removeEventListener('edu:changed', load); };
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setHits(null); return; }
    const h = setTimeout(() => { void edu<Hit[]>('search', { q }).then(setHits).catch(() => setHits([])); }, 150);
    return () => clearTimeout(h);
  }, [q]);

  const go = (h: Hit) => { setHits(null); setQ(''); nav(`/${h.page}?q=${encodeURIComponent(h.name)}`); };
  return (
    <header className="topbar">
      <div className="search-wrap" ref={searchRef}>
        <Search size={18} className="search-ico" />
        <input className="search-input" placeholder={t('topbar.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && hits?.[0]) go(hits[0]); }} />
        {hits && (
          <div className="menu search-menu">
            {hits.length === 0 && <div className="menu-head">{t('topbar.noResults')}</div>}
            {hits.map((h) => (
              <button key={`${h.kind}${h.id}`} onClick={() => go(h)}><b>{h.name}</b> <span className="hint">{h.kind}</span></button>
            ))}
          </div>
        )}
      </div>
      <div className="spacer" />
      <div className="menu-wrap" ref={bellRef}>
        <button className="icon-btn" onClick={() => setBell((b) => !b)} aria-label={t('topbar.notifications')}>
          <Bell size={20} />{notes.length > 0 && <span className="dot">{Math.min(notes.length, 9)}</span>}
        </button>
        {bell && (
          <div className="menu" style={{ minWidth: 320 }}>
            <div className="menu-head">{t('topbar.notifications')}</div>
            {notes.length === 0 && <div className="menu-head">{t('topbar.noNotifications')}</div>}
            {notes.slice(0, 10).map((n, i) => <button key={i} onClick={() => { setBell(false); nav(`/${n.page}`); }}>{n.text}</button>)}
          </div>
        )}
      </div>
      <div className="menu-wrap" ref={mailRef}>
        <button className="icon-btn" onClick={() => setMail((b) => !b)} aria-label={t('nav.payments')}>
          <Mail size={20} />{recent.length > 0 && <span className="dot">{recent.length}</span>}
        </button>
        {mail && (
          <div className="menu" style={{ minWidth: 320 }}>
            <div className="menu-head">{t('nav.payments')}</div>
            {recent.map((p) => <button key={p.id} onClick={() => { setMail(false); nav(`/payments?q=${encodeURIComponent(p.student_name)}`); }}>
              <b>{p.student_name}</b> · {p.amount.toLocaleString(locale)} <span className="hint">{fmtD(p.paid_at, locale)}</span></button>)}
          </div>
        )}
      </div>
      <div className="menu-wrap" ref={menuRef}>
        <button className="profile" onClick={() => setMenu((m) => !m)} aria-label="User menu">
          <span className="avatar">{user?.name.slice(0, 1).toUpperCase()}</span>
          <span className="profile-text"><b>{user?.name}</b><small>{user && t(`role.${user.role}` as Key)}</small></span>
          <ChevronDown size={16} />
        </button>
        {menu && (
          <div className="menu">
            <button onClick={() => { setMenu(false); setPw(true); }}>{t('topbar.profile')}</button>
            <button onClick={() => void logout()}>{t('topbar.logout')}</button>
          </div>
        )}
      </div>
      {pw && <ChangePasswordModal onClose={() => setPw(false)} />}
    </header>
  );
}

export function AppLayout(): ReactNode {
  const { user } = useAuth();
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar />
        <main className="content"><Outlet /></main>
      </div>
      {user?.mustChangePassword && <ChangePasswordModal forced onClose={() => undefined} />}
    </div>
  );
}

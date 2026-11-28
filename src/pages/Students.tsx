import { useEffect, useState } from 'react';
import { useI18n, type Key } from '../i18n';
import { edu, fmtD, fmtMoney0, ymd, type Course, type Payment, type Student, useSettings } from '../lib/edu';
import { Avatar, Badge, CourseIcon, CrudPage, Modal, useToast, type Column, type FieldDef, type Tone } from '../ui';

export const statusTone = (s: string): Tone => (s === 'Active' ? 'success' : s === 'Pending' ? 'warning' : 'neutral');

interface Profile extends Student { courseIds: number[]; courses: (Course & { enrolled_at: string })[]; payments: Payment[]; grades: { score: number; max_score: number; title: string; exam_date: string; course_name: string }[] }

function ProfileModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { t, locale } = useI18n();
  const { currency } = useSettings();
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => { void edu<Profile>('students.get', { id }).then(setP); }, [id]);
  const m = (n: number) => fmtMoney0(n, locale, currency);
  return (
    <Modal title={t('students.profile')} onClose={onClose} footer={<button className="btn" onClick={onClose}>{t('common.close')}</button>}>
      {!p ? t('common.loading') : (
        <div className="profile-grid">
          <div className="row-gap"><Avatar name={p.name} size={48} /><div><h3 style={{ margin: 0 }}>{p.name}</h3><Badge tone={statusTone(p.status)}>{t(`status.${p.status}` as Key)}</Badge></div></div>
          <dl className="kv">
            <dt>{t('common.email')}</dt><dd>{p.email ?? '-'}</dd><dt>{t('common.phone')}</dt><dd>{p.phone ?? '-'}</dd>
            <dt>{t('students.joined')}</dt><dd>{fmtD(p.joined, locale)}</dd><dt>{t('students.guardian')}</dt><dd>{p.guardian ?? '-'}</dd>
            <dt>{t('students.fees')}</dt><dd>{m(p.total_fees)}</dd><dt>{t('students.paid')}</dt><dd>{m(p.total_paid)}</dd>
            <dt>{t('students.balance')}</dt><dd><b style={{ color: p.balance > 0 ? 'var(--danger)' : 'var(--success)' }}>{m(p.balance)}</b></dd>
          </dl>
          <h4>{t('students.enrolled')}</h4>
          {p.courses.length === 0 ? <p className="hint">{t('students.noCourses')}</p> : p.courses.map((c) => (
            <div key={c.id} className="row-gap" style={{ marginBottom: 6 }}><CourseIcon icon={c.icon} color={c.color} size={28} /> {c.name} <span className="hint">{m(c.fee)}</span></div>
          ))}
          <h4>{t('students.payments')}</h4>
          {p.payments.slice(0, 6).map((x) => <div key={x.id} className="line-item"><span>{fmtD(x.paid_at, locale)} · {t(`method.${x.method}` as Key)}</span><b>{m(x.amount)}</b></div>)}
          <h4>{t('students.grades')}</h4>
          {p.grades.slice(0, 6).map((g, i) => <div key={i} className="line-item"><span>{g.title}</span><b>{g.score} / {g.max_score}</b></div>)}
        </div>
      )}
    </Modal>
  );
}

function PayModal({ student, onClose, onDone }: { student: Student; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { currency } = useSettings();
  const [amount, setAmount] = useState(String(Math.round(student.balance) || ''));
  const [method, setMethod] = useState('Cash');
  const [error, setError] = useState('');
  const save = async () => {
    try { await edu('payments.save', { student_id: student.id, amount, method, paid_at: ymd() }); toast.push(t('common.saved'), 'success'); onDone(); onClose(); }
    catch (e) { setError((e as Error).message); }
  };
  return (
    <Modal title={`${t('students.pay')}: ${student.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
      {error && <div className="form-error">{error}</div>}
      <p className="hint">{t('students.balance')}: {fmtMoney0(student.balance, locale, currency)}</p>
      <div className="field"><label>{t('payments.amount')}</label><input className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></div>
      <div className="field"><label>{t('payments.method')}</label>
        <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>{['Cash', 'Card', 'Bank transfer', 'Mobile wallet'].map((x) => <option key={x} value={x}>{t(`method.${x}` as Key)}</option>)}</select></div>
    </Modal>
  );
}

export default function Students() {
  const { t, locale } = useI18n();
  const { currency } = useSettings();
  const [courses, setCourses] = useState<Course[]>([]);
  const [view, setView] = useState<number | null>(null);
  const [pay, setPay] = useState<{ s: Student; done: () => void } | null>(null);
  useEffect(() => { void edu<Course[]>('courses.list', {}).then(setCourses); }, []);
  const statusOpts = ['Active', 'Pending', 'Inactive'].map((s) => ({ value: s, label: t(`status.${s}` as Key) }));
  const courseOpts = courses.map((c) => ({ value: String(c.id), label: c.name }));

  const columns: Column<Student>[] = [
    { key: 'id', header: '#', sortable: true, render: (r) => r.id },
    { key: 'name', header: t('common.name'), sortable: true, render: (r) => <span className="row-gap"><Avatar name={r.name} /> {r.name}</span> },
    { key: 'main_course', header: t('common.course'), sortable: true, render: (r) => <span title={r.course_names ?? ''}>{r.main_course ?? '-'}{(r.course_names ?? '').includes(',') ? ' +' : ''}</span> },
    { key: 'phone', header: t('common.phone'), render: (r) => r.phone ?? '' },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{t(`status.${r.status}` as Key)}</Badge> },
    { key: 'joined', header: t('students.joined'), sortable: true, render: (r) => fmtD(r.joined, locale) },
    { key: 'balance', header: t('students.balance'), sortable: true, render: (r) => (r.balance > 0 ? <b style={{ color: 'var(--danger)' }}>{fmtMoney0(r.balance, locale, currency)}</b> : <span className="hint">-</span>) },
  ];
  const fields: FieldDef[] = [
    { key: 'name', label: t('common.name'), required: true, full: true },
    { key: 'email', label: t('common.email'), type: 'email' }, { key: 'phone', label: t('common.phone') },
    { key: 'gender', label: t('students.gender'), type: 'select', options: [{ value: '', label: '-' }, { value: 'Male', label: t('students.male') }, { value: 'Female', label: t('students.female') }] },
    { key: 'birth_date', label: t('students.birth'), type: 'date' },
    { key: 'guardian', label: t('students.guardian') }, { key: 'joined', label: t('students.joined'), type: 'date' },
    { key: 'status', label: t('common.status'), type: 'select', options: statusOpts },
    { key: 'address', label: t('students.address') },
    { key: 'courseIds', label: t('students.courses'), type: 'multicheck', options: courseOpts },
    { key: 'notes', label: t('common.notes'), type: 'textarea' },
  ];
  return (
    <>
      <CrudPage<Student> title={t('students.title')} newLabel={t('students.new')} editLabel={t('students.edit')} ns="students"
        columns={columns} fields={fields} blank={{ name: '', email: '', phone: '', gender: '', birth_date: '', guardian: '', address: '', notes: '', status: 'Active', joined: ymd(), courseIds: [] }}
        filters={[{ key: 'status', label: t('common.status'), options: statusOpts }, { key: 'courseId', label: t('common.course'), options: courseOpts }]}
        exportCols={[{ key: 'id', label: '#' }, { key: 'name', label: t('common.name') }, { key: 'email', label: t('common.email') }, { key: 'phone', label: t('common.phone') }, { key: 'course_names', label: t('students.courses') }, { key: 'status', label: t('common.status') }, { key: 'joined', label: t('students.joined') }, { key: 'total_fees', label: t('students.fees') }, { key: 'total_paid', label: t('students.paid') }, { key: 'balance', label: t('students.balance') }]}
        toForm={async (r) => { const s = await edu<Student & { courseIds: number[] }>('students.get', { id: r.id }); return { ...s, courseIds: s.courseIds.map(String), email: s.email ?? '', phone: s.phone ?? '', gender: s.gender ?? '', birth_date: s.birth_date ?? '', guardian: s.guardian ?? '', address: s.address ?? '', notes: s.notes ?? '' }; }}
        toPayload={(f) => ({ ...f, courseIds: ((f.courseIds as string[]) ?? []).map(Number) })}
        extraActions={(r, reload) => (<>
          <button className="btn sm" onClick={() => setView(r.id)}>{t('common.view')}</button>
          <button className="btn sm" onClick={() => setPay({ s: r, done: reload })}>$</button>
        </>)} />
      {view !== null && <ProfileModal id={view} onClose={() => setView(null)} />}
      {pay && <PayModal student={pay.s} onClose={() => setPay(null)} onDone={pay.done} />}
    </>
  );
}

import { useEffect, useState } from 'react';
import { useI18n, type Key } from '../i18n';
import { call } from '../lib/api';
import { edu, fmtD, fmtMoney0, ymd, type Payment, type Student, useSettings } from '../lib/edu';
import { CrudPage, StatCard, useToast, type Column, type FieldDef } from '../ui';
import { CreditCard, Landmark, Users, Wallet } from 'lucide-react';
import { useLookups } from './Classes';

interface Summary { total: number; thisMonth: number; outstanding: number; owing: number }
const METHODS = ['Cash', 'Card', 'Bank transfer', 'Mobile wallet'];

export default function Payments() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const s = useSettings();
  const { courses } = useLookups();
  const [students, setStudents] = useState<Student[]>([]);
  const [sum, setSum] = useState<Summary | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { void edu<Student[]>('students.list', {}).then(setStudents); }, []);
  useEffect(() => { void edu<Summary>('payments.summary').then(setSum); }, [tick]);
  const m = (n: number) => fmtMoney0(n, locale, s.currency);

  const columns: Column<Payment>[] = [
    { key: 'paid_at', header: t('common.date'), sortable: true, render: (r) => fmtD(r.paid_at, locale) },
    { key: 'student_name', header: t('payments.student'), sortable: true },
    { key: 'course_name', header: t('common.course'), sortable: true, render: (r) => r.course_name ?? '-' },
    { key: 'amount', header: t('payments.amount'), sortable: true, render: (r) => <b>{m(r.amount)}</b> },
    { key: 'method', header: t('payments.method'), sortable: true, render: (r) => t(`method.${r.method}` as Key) },
    { key: 'note', header: t('payments.note'), render: (r) => r.note ?? '' },
  ];
  const fields: FieldDef[] = [
    { key: 'student_id', label: t('payments.student'), type: 'select', required: true, full: true, options: [{ value: '', label: '-' }, ...students.map((x) => ({ value: String(x.id), label: x.name }))] },
    { key: 'course_id', label: t('common.course'), type: 'select', options: [{ value: '', label: t('common.none') }, ...courses.map((c) => ({ value: String(c.id), label: c.name }))] },
    { key: 'amount', label: t('payments.amount'), type: 'number', min: '0', step: '0.01', required: true },
    { key: 'method', label: t('payments.method'), type: 'select', options: METHODS.map((x) => ({ value: x, label: t(`method.${x}` as Key) })) },
    { key: 'paid_at', label: t('common.date'), type: 'date', required: true },
    { key: 'note', label: t('payments.note'), full: true },
  ];
  const receipt = async (r: Payment) => {
    try {
      await call('print:receipt', { title: s.companyName, subtitle: `${t('payments.print')} #${r.id} - ${fmtD(r.paid_at, locale)}`, lines: [{ label: `${r.student_name}${r.course_name ? ' - ' + r.course_name : ''}`, qty: 1, price: r.amount }], total: r.amount, currency: s.currency, footer: s.receiptFooter, rtl: document.dir === 'rtl' });
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <CrudPage<Payment> title={t('payments.title')} newLabel={t('payments.new')} editLabel={t('payments.edit')} ns="payments" columns={columns} fields={fields}
      reloadKey={tick} onSaved={() => setTick((n) => n + 1)}
      above={sum && (
        <div className="stats">
          <StatCard label={t('payments.collected')} value={m(sum.total)} icon={<Wallet size={22} />} tone="success" />
          <StatCard label={t('payments.thisMonth')} value={m(sum.thisMonth)} icon={<CreditCard size={22} />} />
          <StatCard label={t('payments.outstanding')} value={m(sum.outstanding)} icon={<Landmark size={22} />} tone="warning" />
          <StatCard label={t('payments.owing')} value={sum.owing} icon={<Users size={22} />} tone="danger" />
        </div>
      )}
      blank={{ student_id: '', course_id: '', amount: '', method: 'Cash', paid_at: ymd(), note: '' }}
      filters={[{ key: 'method', label: t('payments.method'), options: METHODS.map((x) => ({ value: x, label: t(`method.${x}` as Key) })) }]}
      exportCols={[{ key: 'paid_at', label: t('common.date') }, { key: 'student_name', label: t('payments.student') }, { key: 'course_name', label: t('common.course') }, { key: 'amount', label: t('payments.amount') }, { key: 'method', label: t('payments.method') }, { key: 'note', label: t('payments.note') }]}
      toForm={(r) => ({ ...r, student_id: String(r.student_id), course_id: r.course_id ? String(r.course_id) : '', note: r.note ?? '' })}
      toPayload={(f) => ({ ...f, student_id: Number(f.student_id), course_id: f.course_id ? Number(f.course_id) : null })}
      extraActions={(r) => <button className="btn sm" title={t('payments.print')} onClick={() => void receipt(r)}>🖨</button>} />
  );
}

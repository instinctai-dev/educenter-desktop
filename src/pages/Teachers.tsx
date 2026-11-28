import { useI18n, type Key } from '../i18n';
import { type Teacher } from '../lib/edu';
import { Avatar, Badge, CrudPage, type Column, type FieldDef } from '../ui';

export default function Teachers() {
  const { t } = useI18n();
  const columns: Column<Teacher>[] = [
    { key: 'name', header: t('common.name'), sortable: true, render: (r) => <span className="row-gap"><Avatar name={r.name} /> {r.name}</span> },
    { key: 'subject', header: t('teachers.subject'), sortable: true, render: (r) => r.subject ?? '' },
    { key: 'email', header: t('common.email'), render: (r) => r.email ?? '' },
    { key: 'phone', header: t('common.phone'), render: (r) => r.phone ?? '' },
    { key: 'courses_count', header: t('teachers.courses'), sortable: true },
    { key: 'classes_count', header: t('teachers.classes'), sortable: true },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={r.status === 'Active' ? 'success' : r.status === 'On leave' ? 'warning' : 'neutral'}>{t(`status.${r.status}` as Key)}</Badge> },
  ];
  const fields: FieldDef[] = [
    { key: 'name', label: t('common.name'), required: true, full: true },
    { key: 'subject', label: t('teachers.subject') },
    { key: 'status', label: t('common.status'), type: 'select', options: ['Active', 'On leave', 'Inactive'].map((s) => ({ value: s, label: t(`status.${s}` as Key) })) },
    { key: 'email', label: t('common.email'), type: 'email' }, { key: 'phone', label: t('common.phone') },
  ];
  return (
    <CrudPage<Teacher> title={t('teachers.title')} newLabel={t('teachers.new')} editLabel={t('teachers.edit')} ns="teachers" columns={columns} fields={fields}
      blank={{ name: '', subject: '', status: 'Active', email: '', phone: '' }}
      filters={[{ key: 'status', label: t('common.status'), options: ['Active', 'On leave', 'Inactive'].map((s) => ({ value: s, label: t(`status.${s}` as Key) })) }]}
      exportCols={[{ key: 'name', label: t('common.name') }, { key: 'subject', label: t('teachers.subject') }, { key: 'email', label: t('common.email') }, { key: 'phone', label: t('common.phone') }, { key: 'courses_count', label: t('teachers.courses') }, { key: 'classes_count', label: t('teachers.classes') }, { key: 'status', label: t('common.status') }]}
      toForm={(r) => ({ ...r, email: r.email ?? '', phone: r.phone ?? '', subject: r.subject ?? '' })} />
  );
}

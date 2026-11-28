import { useEffect, useState } from 'react';
import { useI18n, type Key } from '../i18n';
import { edu, fmtMoney0, type Course, type Teacher, useSettings } from '../lib/edu';
import { Badge, CourseIcon, COURSE_ICONS, CrudPage, type Column, type FieldDef } from '../ui';

export default function Courses() {
  const { t, locale } = useI18n();
  const { currency } = useSettings();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  useEffect(() => { void edu<Teacher[]>('teachers.list', {}).then(setTeachers); }, []);
  const columns: Column<Course>[] = [
    { key: 'name', header: t('common.name'), sortable: true, render: (r) => <span className="row-gap"><CourseIcon icon={r.icon} color={r.color} size={30} /> {r.name}</span> },
    { key: 'teacher_name', header: t('common.teacher'), sortable: true, render: (r) => r.teacher_name ?? '-' },
    { key: 'fee', header: t('courses.fee'), sortable: true, render: (r) => fmtMoney0(r.fee, locale, currency) },
    { key: 'students_count', header: t('courses.seats'), sortable: true, render: (r) => <span><b>{r.students_count}</b> / {r.capacity}</span> },
    { key: 'duration_weeks', header: t('courses.weeks'), sortable: true },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={r.status === 'Active' ? 'success' : 'neutral'}>{t(`status.${r.status}` as Key)}</Badge> },
  ];
  const fields: FieldDef[] = [
    { key: 'name', label: t('common.name'), required: true, full: true },
    { key: 'teacher_id', label: t('common.teacher'), type: 'select', options: [{ value: '', label: t('courses.noTeacher') }, ...teachers.map((x) => ({ value: String(x.id), label: x.name }))] },
    { key: 'status', label: t('common.status'), type: 'select', options: [{ value: 'Active', label: t('status.Active') }, { value: 'Inactive', label: t('status.Inactive') }] },
    { key: 'fee', label: t('courses.fee'), type: 'number', min: '0', step: '0.01', required: true },
    { key: 'capacity', label: t('courses.capacity'), type: 'number', min: '1', required: true },
    { key: 'duration_weeks', label: t('courses.weeks'), type: 'number', min: '1' },
    { key: 'icon', label: t('courses.icon'), type: 'select', options: Object.keys(COURSE_ICONS).map((k) => ({ value: k, label: k })) },
    { key: 'color', label: t('courses.color'), type: 'color' },
    { key: 'description', label: t('courses.description'), type: 'textarea' },
  ];
  return (
    <CrudPage<Course> title={t('courses.title')} newLabel={t('courses.new')} editLabel={t('courses.edit')} ns="courses" columns={columns} fields={fields}
      blank={{ name: '', teacher_id: '', status: 'Active', fee: '0', capacity: '30', duration_weeks: '12', icon: 'book', color: '#2563eb', description: '' }}
      exportCols={[{ key: 'name', label: t('common.name') }, { key: 'teacher_name', label: t('common.teacher') }, { key: 'fee', label: t('courses.fee') }, { key: 'students_count', label: t('courses.seats') }, { key: 'capacity', label: t('courses.capacity') }, { key: 'duration_weeks', label: t('courses.weeks') }, { key: 'status', label: t('common.status') }]}
      toForm={(r) => ({ ...r, teacher_id: r.teacher_id ? String(r.teacher_id) : '', description: r.description ?? '' })}
      toPayload={(f) => ({ ...f, teacher_id: f.teacher_id ? Number(f.teacher_id) : null })} />
  );
}

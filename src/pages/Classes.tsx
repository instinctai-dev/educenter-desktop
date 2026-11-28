import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { dayName, edu, WEEKDAYS, type ClassRow, type Course, type Teacher } from '../lib/edu';
import { CourseIcon, CrudPage, type Column, type FieldDef } from '../ui';

export function useLookups() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  useEffect(() => {
    void edu<Course[]>('courses.list', {}).then(setCourses);
    void edu<Teacher[]>('teachers.list', {}).then(setTeachers);
  }, []);
  return { courses, teachers };
}

export default function Classes() {
  const { t, locale } = useI18n();
  const { courses, teachers } = useLookups();
  const columns: Column<ClassRow>[] = [
    { key: 'course_name', header: t('common.course'), sortable: true, render: (r) => <span className="row-gap"><CourseIcon icon={r.icon} color={r.color} size={28} /> {r.course_name}</span> },
    { key: 'weekday', header: t('classes.day'), sortable: true, render: (r) => dayName(r.weekday, locale) },
    { key: 'start_time', header: t('classes.time'), sortable: true, render: (r) => `${r.start_time} - ${r.end_time}` },
    { key: 'room', header: t('classes.room'), sortable: true },
    { key: 'teacher_name', header: t('common.teacher'), sortable: true, render: (r) => r.teacher_name ?? '-' },
    { key: 'students_count', header: t('nav.students'), sortable: true },
  ];
  const fields: FieldDef[] = [
    { key: 'course_id', label: t('common.course'), type: 'select', required: true, full: true, options: [{ value: '', label: '-' }, ...courses.map((c) => ({ value: String(c.id), label: c.name }))] },
    { key: 'teacher_id', label: t('common.teacher'), type: 'select', options: [{ value: '', label: t('courses.noTeacher') }, ...teachers.map((x) => ({ value: String(x.id), label: x.name }))] },
    { key: 'room', label: t('classes.room'), required: true },
    { key: 'weekday', label: t('classes.day'), type: 'select', options: WEEKDAYS.map((d) => ({ value: String(d), label: dayName(d, locale) })) },
    { key: 'start_time', label: t('classes.start'), type: 'time', required: true }, { key: 'end_time', label: t('classes.end'), type: 'time', required: true },
  ];
  return (
    <CrudPage<ClassRow> title={t('classes.title')} newLabel={t('classes.new')} editLabel={t('classes.edit')} ns="classes" columns={columns} fields={fields}
      blank={{ course_id: '', teacher_id: '', room: '', weekday: String(new Date().getDay()), start_time: '09:00', end_time: '10:30' }}
      filters={[{ key: 'courseId', label: t('common.course'), options: courses.map((c) => ({ value: String(c.id), label: c.name })) }, { key: 'teacherId', label: t('common.teacher'), options: teachers.map((x) => ({ value: String(x.id), label: x.name })) }]}
      exportCols={[{ key: 'course_name', label: t('common.course') }, { key: 'weekday', label: t('classes.day') }, { key: 'start_time', label: t('classes.start') }, { key: 'end_time', label: t('classes.end') }, { key: 'room', label: t('classes.room') }, { key: 'teacher_name', label: t('common.teacher') }]}
      toForm={(r) => ({ ...r, course_id: String(r.course_id), teacher_id: r.teacher_id ? String(r.teacher_id) : '', weekday: String(r.weekday) })}
      toPayload={(f) => ({ ...f, course_id: Number(f.course_id), teacher_id: f.teacher_id ? Number(f.teacher_id) : null, weekday: Number(f.weekday) })} />
  );
}

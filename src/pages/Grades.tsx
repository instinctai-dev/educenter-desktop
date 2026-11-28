import { useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { useI18n } from '../i18n';
import { edu, letter, pageRows } from '../lib/edu';
import { Avatar, Badge, DataTable, ExportButton, type Column } from '../ui';
import { useLookups } from './Classes';

interface Row extends Record<string, unknown> { id: number; name: string; course_name: string; exams_taken: number; avg_pct: number; best_pct: number }

export default function Grades() {
  const { t } = useI18n();
  const { courses } = useLookups();
  const [course, setCourse] = useState('');
  const query = useRef<ListQuery>({});
  const fetchRows = async (q: ListQuery) => pageRows(await edu<(Row & { key?: string })[]>('grades.overview', { q: q.search, courseId: q.filters?.courseId ?? '' }).then((r) => r.map((x, i) => ({ ...x, id: i + 1, sid: x.id }))), q);
  const columns: Column<Row>[] = [
    { key: 'name', header: t('grades.student'), sortable: true, render: (r) => <span className="row-gap"><Avatar name={r.name} /> {r.name}</span> },
    { key: 'course_name', header: t('common.course'), sortable: true },
    { key: 'exams_taken', header: t('grades.taken'), sortable: true },
    { key: 'avg_pct', header: t('grades.average'), sortable: true, render: (r) => (
      <div className="bar-cell"><div className="bar"><i style={{ width: `${Math.round(r.avg_pct)}%`, background: r.avg_pct >= 70 ? 'var(--success)' : r.avg_pct >= 60 ? 'var(--warning)' : 'var(--danger)' }} /></div>{Math.round(r.avg_pct)}%</div>) },
    { key: 'best_pct', header: t('grades.best'), sortable: true, render: (r) => `${Math.round(r.best_pct)}%` },
    { key: 'letter', header: t('grades.letter'), render: (r) => <Badge tone={r.avg_pct >= 80 ? 'success' : r.avg_pct >= 60 ? 'warning' : 'danger'}>{letter(r.avg_pct)}</Badge> },
  ];
  const getExport = async () => {
    const rows = await edu<Row[]>('grades.overview', { q: query.current.search, courseId: course });
    return { title: t('grades.title'), columns: [{ key: 'name', label: t('grades.student') }, { key: 'course_name', label: t('common.course') }, { key: 'exams_taken', label: t('grades.taken') }, { key: 'avg_pct', label: t('grades.average') }, { key: 'best_pct', label: t('grades.best') }], rows: rows.map((r) => ({ ...r, avg_pct: Math.round(r.avg_pct), best_pct: Math.round(r.best_pct) })) };
  };
  return (
    <>
      <div className="page-head"><h1>{t('grades.title')}</h1><div className="toolbar"><ExportButton getData={getExport} /></div></div>
      <DataTable<Row> columns={columns} fetch={fetchRows} filters={{ courseId: course }} onQueryChange={(q) => { query.current = q; }}
        toolbar={<select className="select" style={{ width: 'auto' }} value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">{t('common.course')}: {t('common.all')}</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>} />
    </>
  );
}

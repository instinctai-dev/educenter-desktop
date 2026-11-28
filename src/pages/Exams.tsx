import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { edu, fmtD, ymd, type Exam } from '../lib/edu';
import { Badge, CrudPage, Modal, useToast, type Column, type FieldDef } from '../ui';
import { useLookups } from './Classes';

interface GradeData { exam: Exam & { course_name: string }; rows: { student_id: number; name: string; score: number | null }[] }

function GradeModal({ examId, onClose, onDone }: { examId: number; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [d, setD] = useState<GradeData | null>(null);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [errs, setErrs] = useState<Record<number, string>>({});
  useEffect(() => {
    void edu<GradeData>('grades.forExam', { examId }).then((r) => { setD(r); setVals(Object.fromEntries(r.rows.map((x) => [x.student_id, x.score === null ? '' : String(x.score)]))); });
  }, [examId]);
  const commit = async (sid: number) => {
    try { await edu('grades.set', { examId, student_id: sid, score: vals[sid] ?? '' }); setErrs((e) => ({ ...e, [sid]: '' })); onDone(); }
    catch (e) { setErrs((o) => ({ ...o, [sid]: (e as Error).message })); toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={d ? t('exams.gradesFor', { name: d.exam.title }) : t('exams.enterGrades')} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>{t('common.close')}</button>}>
      {!d ? t('common.loading') : d.rows.length === 0 ? <p className="hint">{t('exams.noStudents')}</p> : (
        <table className="table">
          <thead><tr><th>{t('common.name')}</th><th style={{ width: 150 }}>{t('exams.score')} (/ {d.exam.max_score})</th></tr></thead>
          <tbody>{d.rows.map((r) => (
            <tr key={r.student_id}><td>{r.name}</td><td>
              <input className="input" type="number" min="0" max={d.exam.max_score} step="0.5" value={vals[r.student_id] ?? ''} aria-label={r.name}
                onChange={(e) => setVals((v) => ({ ...v, [r.student_id]: e.target.value }))} onBlur={() => void commit(r.student_id)}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} style={errs[r.student_id] ? { borderColor: 'var(--danger)' } : undefined} />
            </td></tr>))}</tbody>
        </table>
      )}
    </Modal>
  );
}

export default function Exams() {
  const { t, locale } = useI18n();
  const { courses } = useLookups();
  const [grade, setGrade] = useState<{ id: number; done: () => void } | null>(null);
  const today = ymd();
  const columns: Column<Exam>[] = [
    { key: 'title', header: t('exams.examTitle'), sortable: true },
    { key: 'course_name', header: t('common.course'), sortable: true },
    { key: 'exam_date', header: t('common.date'), sortable: true, render: (r) => <span>{fmtD(r.exam_date, locale)} {r.exam_date >= today && <Badge tone="info">{t('exams.upcoming')}</Badge>}</span> },
    { key: 'max_score', header: t('exams.max'), sortable: true },
    { key: 'graded', header: t('exams.graded'), sortable: true, render: (r) => `${r.graded} / ${r.enrolled}` },
    { key: 'avg_pct', header: t('exams.avg'), sortable: true, render: (r) => (r.avg_pct === null ? '-' : `${Math.round(r.avg_pct)}%`) },
  ];
  const fields: FieldDef[] = [
    { key: 'title', label: t('exams.examTitle'), required: true, full: true },
    { key: 'course_id', label: t('common.course'), type: 'select', required: true, options: [{ value: '', label: '-' }, ...courses.map((c) => ({ value: String(c.id), label: c.name }))] },
    { key: 'exam_date', label: t('common.date'), type: 'date', required: true },
    { key: 'max_score', label: t('exams.max'), type: 'number', min: '1', required: true },
    { key: 'notes', label: t('common.notes'), type: 'textarea' },
  ];
  return (
    <>
      <CrudPage<Exam> title={t('exams.title')} newLabel={t('exams.new')} editLabel={t('exams.edit')} ns="exams" columns={columns} fields={fields}
        blank={{ title: '', course_id: '', exam_date: today, max_score: '100', notes: '' }}
        filters={[{ key: 'courseId', label: t('common.course'), options: courses.map((c) => ({ value: String(c.id), label: c.name })) }]}
        exportCols={[{ key: 'title', label: t('exams.examTitle') }, { key: 'course_name', label: t('common.course') }, { key: 'exam_date', label: t('common.date') }, { key: 'max_score', label: t('exams.max') }, { key: 'graded', label: t('exams.graded') }, { key: 'enrolled', label: t('nav.students') }, { key: 'avg_pct', label: t('exams.avg') }]}
        toForm={(r) => ({ ...r, course_id: String(r.course_id), notes: r.notes ?? '' })}
        toPayload={(f) => ({ ...f, course_id: Number(f.course_id) })}
        extraActions={(r, reload) => <button className="btn sm" onClick={() => setGrade({ id: r.id, done: reload })}>{t('exams.enterGrades')}</button>} />
      {grade && <GradeModal examId={grade.id} onClose={() => { setGrade(null); grade.done(); }} onDone={() => window.dispatchEvent(new Event('edu:changed'))} />}
    </>
  );
}

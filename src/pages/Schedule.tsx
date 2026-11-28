import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n, type Key } from '../i18n';
import { dayName, edu, type ClassRow } from '../lib/edu';
import { useAuth } from '../lib/auth';
import { CourseIcon } from '../ui';

const ORDER = [6, 0, 1, 2, 3, 4, 5]; // week starts on Saturday

export default function Schedule() {
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<ClassRow[]>([]);
  useEffect(() => {
    const load = () => void edu<ClassRow[]>('classes.list', {}).then(setRows);
    load(); window.addEventListener('edu:changed', load);
    return () => window.removeEventListener('edu:changed', load);
  }, []);
  const today = new Date().getDay();
  return (
    <>
      <div className="page-head">
        <h1>{t('schedule.title')}</h1>
        {hasRole('admin', 'manager') && <button className="btn primary" onClick={() => nav('/classes?new=1')}>+ {t('classes.new')}</button>}
      </div>
      <div className="week">
        {ORDER.map((wd) => {
          const items = rows.filter((r) => r.weekday === wd);
          return (
            <div key={wd} className={`day-col ${wd === today ? 'today' : ''}`}>
              <div className="day-head">{dayName(wd, locale)}{wd === today && <span className="badge primary" style={{ marginInlineStart: 6 }}>{t('common.today')}</span>}</div>
              {items.length === 0 && <div className="hint" style={{ padding: 8 }}>{t('schedule.noClasses')}</div>}
              {items.map((c) => (
                <button key={c.id} className="slot" style={{ borderInlineStartColor: c.color }} onClick={() => nav(`/classes?q=${encodeURIComponent(c.course_name)}`)}>
                  <span className="slot-time">{c.start_time} - {c.end_time}</span>
                  <span className="slot-name"><CourseIcon icon={c.icon} color={c.color} size={18} /> {c.course_name}</span>
                  <span className="hint">{t('classes.room')} {c.room}{c.teacher_name ? ` · ${c.teacher_name}` : ''}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
export type { Key };

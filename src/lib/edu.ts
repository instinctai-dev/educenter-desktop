import { useEffect, useState } from 'react';
import type { ListQuery, ListResult } from '../../shared/types';
import { call } from './api';

/** Calls a method of the education-center API in the main process (see electron/edu.ts). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const edu = <T = any>(method: string, args?: unknown) => call<T>('edu:call', { method, args });

/** Client-side sort + paging for lists the API returns in full (a few thousand rows at most). */
export function pageRows<T>(rows: T[], q: ListQuery): ListResult<T> {
  const pageSize = q.pageSize ?? 10;
  const page = q.page ?? 1;
  const sort = q.sort && q.sort !== 'id' ? q.sort : null;
  let out = rows;
  if (sort) {
    const dir = q.dir === 'desc' ? -1 : 1;
    out = [...rows].sort((a, b) => {
      const x = (a as Record<string, unknown>)[sort] ?? '';
      const y = (b as Record<string, unknown>)[sort] ?? '';
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
    });
  }
  return { rows: out.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize };
}

export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fmtD = (s: string | null | undefined, locale: string) => {
  if (!s) return '';
  const d = new Date(`${s.slice(0, 10)}T00:00:00`);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
};
export const fmtMoney0 = (n: number, locale: string, currency: string) => {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n); }
  catch { return `${Math.round(n).toLocaleString(locale)} ${currency}`; }
};
export const fmt12 = (hm: string) => hm;
export const letter = (pct: number) => (pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F');
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
export const dayName = (wd: number, locale: string, width: 'long' | 'short' = 'long') =>
  new Date(2024, 0, 7 + wd).toLocaleDateString(locale, { weekday: width }); // 2024-01-07 is a Sunday

export interface Settings { companyName: string; currency: string; receiptFooter: string }
let cache: Promise<Settings> | null = null;
export const loadSettings = (): Promise<Settings> => (cache ??= call<Record<string, string>>('settings:get').then((r) => ({ companyName: 'EduCenter', currency: 'EGP', receiptFooter: '', ...r })));
export const resetSettingsCache = () => { cache = null; };
export function useSettings(): Settings {
  const [s, setS] = useState<Settings>({ companyName: 'EduCenter', currency: 'EGP', receiptFooter: '' });
  useEffect(() => { void loadSettings().then(setS); }, []);
  return s;
}

export interface Student extends Record<string, unknown> { id: number; name: string; email: string | null; phone: string | null; gender: string | null; birth_date: string | null; guardian: string | null; address: string | null; notes: string | null; status: 'Active' | 'Pending' | 'Inactive'; joined: string; course_names: string | null; main_course: string | null; total_fees: number; total_paid: number; balance: number }
export interface Course extends Record<string, unknown> { id: number; name: string; icon: string; color: string; teacher_id: number | null; teacher_name: string | null; fee: number; capacity: number; duration_weeks: number; description: string | null; status: string; students_count: number }
export interface Teacher extends Record<string, unknown> { id: number; name: string; email: string | null; phone: string | null; subject: string | null; status: string; courses_count: number; classes_count: number }
export interface ClassRow extends Record<string, unknown> { id: number; course_id: number; teacher_id: number | null; room: string; weekday: number; start_time: string; end_time: string; course_name: string; color: string; icon: string; teacher_name: string | null; students_count: number; state?: string }
export interface Exam extends Record<string, unknown> { id: number; course_id: number; title: string; exam_date: string; max_score: number; notes: string | null; course_name: string; color: string; graded: number; enrolled: number; avg_pct: number | null }
export interface Payment extends Record<string, unknown> { id: number; student_id: number; course_id: number | null; amount: number; method: string; paid_at: string; note: string | null; student_name: string; course_name: string | null }

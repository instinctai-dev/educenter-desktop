import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../electron/db/migrations';
import { createEdu } from '../electron/edu';
import { Repository } from '../electron/db/repository';
import { hashPassword, login, seedAdmin } from '../electron/auth';

const fresh = () => { const db = new Database(':memory:'); db.pragma('foreign_keys = ON'); runMigrations(db); return { db, api: createEdu(db) }; };
const fails = (fn: () => unknown, msg: RegExp) => expect(fn).toThrow(msg);

describe('migrations and seed', () => {
  it('apply once, in order, and seed the demo data', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db)).toEqual([1, 2]);
    expect(runMigrations(db)).toEqual([]);
    const { api } = { api: createEdu(db) };
    expect(api['db.stats']()).toMatchObject({ students: 248, courses: 18, teachers: 12 });
    expect(api['dashboard']().kpis.todayClasses).toBeGreaterThan(0);
  });
  it('db.reset restores demo data and db.clear empties it', () => {
    const { api } = fresh();
    api['db.clear']();
    expect(api['db.stats']().students).toBe(0);
    api['db.reset']();
    expect(api['db.stats']().students).toBe(248);
  });
});

describe('students', () => {
  it('validates input and enforces unique email', () => {
    const { api } = fresh();
    fails(() => api['students.save']({ name: 'x' }), /name is required/);
    fails(() => api['students.save']({ name: 'Valid Name', email: 'nope' }), /Email is not valid/);
    fails(() => api['students.save']({ name: 'Valid Name', phone: 'abc' }), /Phone/);
    const a = api['students.save']({ name: 'Test Student', email: 'ts@example.com', courseIds: [1] });
    fails(() => api['students.save']({ name: 'Other One', email: 'ts@example.com' }), /already exists/);
    const s = api['students.get']({ id: a.id });
    expect(s.courseIds).toEqual([1]);
    api['students.save']({ id: a.id, name: 'Test Student', email: 'ts@example.com', courseIds: [2, 3] });
    expect(api['students.get']({ id: a.id }).courseIds.sort()).toEqual([2, 3]);
    api['students.remove']({ id: a.id });
    fails(() => api['students.get']({ id: a.id }), /not found/);
  });
  it('refuses to enroll into a full course', () => {
    const { api } = fresh();
    const c = api['courses.save']({ name: 'Tiny', fee: 10, capacity: 1 });
    api['students.save']({ name: 'First One', courseIds: [c.id] });
    fails(() => api['students.save']({ name: 'Second One', courseIds: [c.id] }), /is full/);
  });
  it('computes balances from enrollments and payments', () => {
    const { api } = fresh();
    const c = api['courses.save']({ name: 'Paid', fee: 500, capacity: 5 });
    const s = api['students.save']({ name: 'Payer One', courseIds: [c.id] });
    expect(api['students.get']({ id: s.id }).balance).toBe(500);
    api['payments.save']({ student_id: s.id, amount: 200 });
    expect(api['students.get']({ id: s.id }).balance).toBe(300);
    fails(() => api['payments.save']({ student_id: s.id, amount: 0 }), /above 0/);
    fails(() => api['payments.save']({ student_id: s.id, amount: 5, paid_at: '2999-01-01' }), /future/);
  });
});

describe('courses, classes, exams', () => {
  it('validates courses', () => {
    const { api } = fresh();
    fails(() => api['courses.save']({ name: '', fee: 1, capacity: 1 }), /required/);
    fails(() => api['courses.save']({ name: 'Neg', fee: -1, capacity: 1 }), /negative/);
    fails(() => api['courses.save']({ name: 'English Language', fee: 1, capacity: 1 }), /already exists/);
  });
  it('rejects class time and room/teacher clashes', () => {
    const { api } = fresh();
    const c = api['courses.save']({ name: 'Sched', fee: 1, capacity: 5 });
    api['classes.save']({ course_id: c.id, room: 'Z9', weekday: 2, start_time: '10:00', end_time: '11:00' });
    fails(() => api['classes.save']({ course_id: c.id, room: 'Z9', weekday: 2, start_time: '10:30', end_time: '11:30' }), /already booked/);
    fails(() => api['classes.save']({ course_id: c.id, room: 'Z8', weekday: 2, start_time: '12:00', end_time: '11:00' }), /after start/);
    api['classes.save']({ course_id: c.id, room: 'Z9', weekday: 2, start_time: '11:00', end_time: '12:00' });
  });
  it('enforces score limits', () => {
    const { api } = fresh();
    const c = api['courses.save']({ name: 'Exams', fee: 1, capacity: 5 });
    const s = api['students.save']({ name: 'Exam Taker', courseIds: [c.id] });
    const x = api['exams.save']({ course_id: c.id, title: 'T1', exam_date: '2026-01-01', max_score: 50 });
    api['grades.set']({ examId: x.id, student_id: s.id, score: 40 });
    fails(() => api['grades.set']({ examId: x.id, student_id: s.id, score: 51 }), /between 0 and 50/);
    fails(() => api['exams.save']({ id: x.id, course_id: c.id, title: 'T1', exam_date: '2026-01-01', max_score: 30 }), /above the new maximum/);
    expect(api['grades.forExam']({ examId: x.id }).rows[0].score).toBe(40);
    api['grades.set']({ examId: x.id, student_id: s.id, score: '' });
    expect(api['grades.forExam']({ examId: x.id }).rows[0].score).toBeNull();
  });
});

describe('reports and auth', () => {
  it('summarises revenue and grade distribution', () => {
    const { api } = fresh();
    const r = api['reports.summary']({});
    expect(r.totals.students).toBe(248);
    expect(r.totals.revenue).toBeGreaterThan(0);
    expect(r.dist.reduce((a: number, d: { n: number }) => a + d.n, 0)).toBeGreaterThan(0);
    expect(api['search']({ q: 'Omar' }).length).toBeGreaterThan(0);
  });
  it('repository ignores unknown columns for registered entities', () => {
    const { db } = fresh();
    const repo = new Repository(db, { table: 'teachers', columns: ['name'], searchable: ['name'] });
    expect(repo.create({ name: 'Zed', evil: 1 }).name).toBe('Zed');
  });
  it('seeds admin and verifies passwords', () => {
    const { db } = fresh();
    seedAdmin(db);
    expect(login(db, 'admin', 'admin123').mustChangePassword).toBe(true);
    expect(() => login(db, 'admin', 'nope')).toThrow();
    expect(hashPassword('a', 's').hash).toBe(hashPassword('a', 's').hash);
  });
});

/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-explicit-any */
// @ts-nocheck -- thin SQL layer with loose row types; behaviour is covered by tests/edu.test.ts
import type Database from 'better-sqlite3';
import { seedDemoData } from './db/migrations/002_education';

// Business rules and validation for the education center. Every method throws Error('readable message') on bad input.
// ---------- helpers ----------
const bad = (msg: string): never => { throw new Error(msg); };
const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const nul = (v) => { const s = str(v); return s === '' ? null : s; };
const num = (v, label) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || Number.isNaN(n)) bad(`${label} must be a number`);
  return n;
};
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isPhone = (s) => /^[+()\d][\d\s()+-]{5,19}$/.test(s);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };


export type EduApi = Record<string, (arg?: any) => any>;

export function createEdu(db: Database.Database): EduApi {
  const q = {
    all: (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    get: (sql: string, ...p: any[]) => db.prepare(sql).get(...p),
    run: (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
  };
  const tx = (fn: () => any) => db.transaction(fn);
  const api = {};

  // ---------- teachers ----------
  api['teachers.list'] = ({ q: text = '', status = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`SELECT t.*, (SELECT COUNT(*) FROM courses c WHERE c.teacher_id=t.id) AS courses_count,
        (SELECT COUNT(*) FROM classes k WHERE k.teacher_id=t.id) AS classes_count
      FROM teachers t WHERE (t.name LIKE ? OR t.email LIKE ? OR t.subject LIKE ? OR t.phone LIKE ?) AND (?='' OR t.status=?)
      ORDER BY t.name`, like, like, like, like, status, status);
  };
  api['teachers.save'] = (t) => {
    const name = str(t.name); if (!name) bad('Teacher name is required');
    const email = nul(t.email); if (email && !isEmail(email)) bad('Email is not valid');
    const phone = nul(t.phone); if (phone && !isPhone(phone)) bad('Phone number is not valid');
    const status = t.status || 'Active';
    try {
      if (t.id) {
        q.run('UPDATE teachers SET name=?,email=?,phone=?,subject=?,status=? WHERE id=?', name, email, phone, nul(t.subject), status, t.id);
        return { id: t.id };
      }
      return { id: q.run('INSERT INTO teachers(name,email,phone,subject,status) VALUES(?,?,?,?,?)', name, email, phone, nul(t.subject), status).lastInsertRowid };
    } catch (e) { if (/UNIQUE/.test(e.message)) bad('A teacher with this email already exists'); throw e; }
  };
  api['teachers.remove'] = ({ id }) => { q.run('DELETE FROM teachers WHERE id=?', id); return true; };

  // ---------- courses ----------
  api['courses.list'] = ({ q: text = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`SELECT c.*, t.name AS teacher_name,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) AS students_count
      FROM courses c LEFT JOIN teachers t ON t.id=c.teacher_id
      WHERE c.name LIKE ? OR IFNULL(t.name,'') LIKE ? ORDER BY c.name`, like, like);
  };
  api['courses.save'] = (c) => {
    const name = str(c.name); if (!name) bad('Course name is required');
    const fee = num(c.fee, 'Fee'); if (fee < 0) bad('Fee cannot be negative');
    const capacity = Math.round(num(c.capacity, 'Capacity')); if (capacity < 1) bad('Capacity must be at least 1');
    const weeks = Math.round(num(c.duration_weeks || 12, 'Duration')); if (weeks < 1) bad('Duration must be at least 1 week');
    if (c.id) {
      const cnt = q.get('SELECT COUNT(*) n FROM enrollments WHERE course_id=?', c.id).n;
      if (capacity < cnt) bad(`Capacity cannot be lower than the ${cnt} students already enrolled`);
    }
    const args = [name, c.icon || 'book', c.color || '#2563eb', c.teacher_id || null, fee, capacity, weeks, nul(c.description), c.status || 'Active'];
    try {
      if (c.id) { q.run('UPDATE courses SET name=?,icon=?,color=?,teacher_id=?,fee=?,capacity=?,duration_weeks=?,description=?,status=? WHERE id=?', ...args, c.id); return { id: c.id }; }
      return { id: q.run('INSERT INTO courses(name,icon,color,teacher_id,fee,capacity,duration_weeks,description,status) VALUES(?,?,?,?,?,?,?,?,?)', ...args).lastInsertRowid };
    } catch (e) { if (/UNIQUE/.test(e.message)) bad('A course with this name already exists'); throw e; }
  };
  api['courses.remove'] = ({ id }) => { q.run('DELETE FROM courses WHERE id=?', id); return true; };

  // ---------- students ----------
  const studentSelect = `SELECT s.*,
      (SELECT GROUP_CONCAT(c.name, ', ') FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=s.id) AS course_names,
      (SELECT c.name FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=s.id ORDER BY e.enrolled_at DESC, e.id DESC LIMIT 1) AS main_course,
      (SELECT COALESCE(SUM(c.fee),0) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=s.id) AS total_fees,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.student_id=s.id) AS total_paid
    FROM students s`;
  api['students.list'] = ({ q: text = '', status = '', courseId = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`${studentSelect}
      WHERE (s.name LIKE ? OR IFNULL(s.email,'') LIKE ? OR IFNULL(s.phone,'') LIKE ?)
        AND (?='' OR s.status=?)
        AND (?='' OR EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id=s.id AND e.course_id=?))
      ORDER BY s.id DESC`, like, like, like, status, status, String(courseId), courseId || 0)
      .map((s) => ({ ...s, balance: Math.max(0, s.total_fees - s.total_paid) }));
  };
  api['students.get'] = ({ id }) => {
    const s = q.get(`${studentSelect} WHERE s.id=?`, id);
    if (!s) bad('Student not found');
    s.courseIds = q.all('SELECT course_id FROM enrollments WHERE student_id=?', id).map((r) => r.course_id);
    s.courses = q.all('SELECT c.id,c.name,c.fee,c.color,c.icon,e.enrolled_at FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? ORDER BY c.name', id);
    s.payments = q.all('SELECT p.*, c.name AS course_name FROM payments p LEFT JOIN courses c ON c.id=p.course_id WHERE p.student_id=? ORDER BY p.paid_at DESC, p.id DESC', id);
    s.grades = q.all(`SELECT g.score, x.max_score, x.title, x.exam_date, c.name AS course_name FROM grades g
      JOIN exams x ON x.id=g.exam_id JOIN courses c ON c.id=x.course_id WHERE g.student_id=? ORDER BY x.exam_date DESC`, id);
    s.balance = Math.max(0, s.total_fees - s.total_paid);
    return s;
  };
  api['students.save'] = (s) => {
    const name = str(s.name); if (name.length < 2) bad('Student name is required (at least 2 characters)');
    const email = nul(s.email); if (email && !isEmail(email)) bad('Email is not valid');
    const phone = nul(s.phone); if (phone && !isPhone(phone)) bad('Phone number is not valid');
    const bd = nul(s.birth_date); if (bd && (!isDate(bd) || bd > ymd(new Date()))) bad('Birth date is not valid');
    const joined = nul(s.joined) || ymd(new Date()); if (!isDate(joined)) bad('Joined date is not valid');
    const status = s.status || 'Active';
    const courseIds = [...new Set((s.courseIds || []).map(Number))];
    // capacity check for newly added courses
    const existing = s.id ? q.all('SELECT course_id FROM enrollments WHERE student_id=?', s.id).map((r) => r.course_id) : [];
    for (const cid of courseIds.filter((c) => !existing.includes(c))) {
      const c = q.get('SELECT name,capacity,(SELECT COUNT(*) FROM enrollments WHERE course_id=courses.id) n FROM courses WHERE id=?', cid);
      if (!c) bad('Selected course no longer exists');
      if (c.n >= c.capacity) bad(`"${c.name}" is full (${c.capacity} seats)`);
    }
    return tx(() => {
      let id = s.id;
      try {
        if (id) q.run('UPDATE students SET name=?,email=?,phone=?,gender=?,birth_date=?,guardian=?,address=?,notes=?,status=?,joined=? WHERE id=?',
          name, email, phone, nul(s.gender), bd, nul(s.guardian), nul(s.address), nul(s.notes), status, joined, id);
        else id = q.run('INSERT INTO students(name,email,phone,gender,birth_date,guardian,address,notes,status,joined) VALUES(?,?,?,?,?,?,?,?,?,?)',
          name, email, phone, nul(s.gender), bd, nul(s.guardian), nul(s.address), nul(s.notes), status, joined).lastInsertRowid;
      } catch (e) { if (/UNIQUE/.test(e.message)) bad('A student with this email already exists'); throw e; }
      for (const cid of existing.filter((c) => !courseIds.includes(c))) q.run('DELETE FROM enrollments WHERE student_id=? AND course_id=?', id, cid);
      for (const cid of courseIds.filter((c) => !existing.includes(c))) q.run('INSERT INTO enrollments(student_id,course_id,enrolled_at) VALUES(?,?,?)', id, cid, joined);
      return { id };
    })();
  };
  api['students.remove'] = ({ id }) => { q.run('DELETE FROM students WHERE id=?', id); return true; };

  // ---------- classes / schedule ----------
  api['classes.list'] = ({ weekday = null, courseId = '', teacherId = '' } = {}) => q.all(`
    SELECT k.*, c.name AS course_name, c.color, c.icon, t.name AS teacher_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=k.course_id) AS students_count
    FROM classes k JOIN courses c ON c.id=k.course_id LEFT JOIN teachers t ON t.id=k.teacher_id
    WHERE (? IS NULL OR k.weekday=?) AND (?='' OR k.course_id=?) AND (?='' OR k.teacher_id=?)
    ORDER BY k.weekday, k.start_time`, weekday, weekday, String(courseId), courseId || 0, String(teacherId), teacherId || 0);
  api['classes.save'] = (k) => {
    if (!k.course_id) bad('Choose a course');
    const room = str(k.room); if (!room) bad('Room is required');
    const weekday = Number(k.weekday); if (!(weekday >= 0 && weekday <= 6)) bad('Choose a day');
    if (!isTime(str(k.start_time)) || !isTime(str(k.end_time))) bad('Start and end time must look like 09:00');
    if (k.end_time <= k.start_time) bad('End time must be after start time');
    const teacherId = k.teacher_id || q.get('SELECT teacher_id t FROM courses WHERE id=?', k.course_id)?.t || null;
    const clash = (col, val, label) => {
      if (!val) return;
      const r = q.get(`SELECT k.id, c.name FROM classes k JOIN courses c ON c.id=k.course_id WHERE k.${col}=? AND k.weekday=? AND k.id<>? AND k.start_time<? AND k.end_time>?`,
        val, weekday, k.id || 0, k.end_time, k.start_time);
      if (r) bad(`${label} is already booked at that time (${r.name})`);
    };
    clash('room', room, `Room ${room}`);
    clash('teacher_id', teacherId, 'This teacher');
    if (k.id) { q.run('UPDATE classes SET course_id=?,teacher_id=?,room=?,weekday=?,start_time=?,end_time=? WHERE id=?', k.course_id, teacherId, room, weekday, k.start_time, k.end_time, k.id); return { id: k.id }; }
    return { id: q.run('INSERT INTO classes(course_id,teacher_id,room,weekday,start_time,end_time) VALUES(?,?,?,?,?,?)', k.course_id, teacherId, room, weekday, k.start_time, k.end_time).lastInsertRowid };
  };
  api['classes.remove'] = ({ id }) => { q.run('DELETE FROM classes WHERE id=?', id); return true; };
  const todayClasses = () => {
    const wd = new Date().getDay(); const hm = nowHM();
    return api['classes.list']({ weekday: wd }).map((k) => ({ ...k, state: hm >= k.end_time ? 'Done' : hm >= k.start_time ? 'Ongoing' : 'Upcoming' }));
  };

  // ---------- exams & grades ----------
  api['exams.list'] = ({ q: text = '', courseId = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`SELECT x.*, c.name AS course_name, c.color,
      (SELECT COUNT(*) FROM grades g WHERE g.exam_id=x.id) AS graded,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=x.course_id) AS enrolled,
      (SELECT AVG(g.score*100.0/x.max_score) FROM grades g WHERE g.exam_id=x.id) AS avg_pct
      FROM exams x JOIN courses c ON c.id=x.course_id WHERE (x.title LIKE ? OR c.name LIKE ?) AND (?='' OR x.course_id=?)
      ORDER BY x.exam_date DESC, x.id DESC`, like, like, String(courseId), courseId || 0);
  };
  api['exams.save'] = (x) => {
    if (!x.course_id) bad('Choose a course');
    const title = str(x.title); if (!title) bad('Exam title is required');
    if (!isDate(str(x.exam_date))) bad('Exam date is required');
    const max = num(x.max_score, 'Maximum score'); if (max <= 0) bad('Maximum score must be above 0');
    if (x.id) {
      const over = q.get('SELECT COUNT(*) n FROM grades WHERE exam_id=? AND score>?', x.id, max).n;
      if (over) bad(`${over} existing grade(s) are above the new maximum score`);
      q.run('UPDATE exams SET course_id=?,title=?,exam_date=?,max_score=?,notes=? WHERE id=?', x.course_id, title, x.exam_date, max, nul(x.notes), x.id);
      return { id: x.id };
    }
    return { id: q.run('INSERT INTO exams(course_id,title,exam_date,max_score,notes) VALUES(?,?,?,?,?)', x.course_id, title, x.exam_date, max, nul(x.notes)).lastInsertRowid };
  };
  api['exams.remove'] = ({ id }) => { q.run('DELETE FROM exams WHERE id=?', id); return true; };
  api['grades.forExam'] = ({ examId }) => {
    const exam = q.get('SELECT x.*, c.name AS course_name FROM exams x JOIN courses c ON c.id=x.course_id WHERE x.id=?', examId);
    if (!exam) bad('Exam not found');
    const rows = q.all(`SELECT s.id AS student_id, s.name, g.score FROM enrollments e JOIN students s ON s.id=e.student_id
      LEFT JOIN grades g ON g.exam_id=? AND g.student_id=s.id WHERE e.course_id=? ORDER BY s.name`, examId, exam.course_id);
    return { exam, rows };
  };
  api['grades.set'] = ({ examId, student_id, score }) => {
    const exam = q.get('SELECT max_score FROM exams WHERE id=?', examId); if (!exam) bad('Exam not found');
    if (score === '' || score === null || score === undefined) { q.run('DELETE FROM grades WHERE exam_id=? AND student_id=?', examId, student_id); return true; }
    const n = num(score, 'Score');
    if (n < 0 || n > exam.max_score) bad(`Score must be between 0 and ${exam.max_score}`);
    q.run('INSERT INTO grades(exam_id,student_id,score) VALUES(?,?,?) ON CONFLICT(exam_id,student_id) DO UPDATE SET score=excluded.score', examId, student_id, n);
    return true;
  };
  api['grades.overview'] = ({ q: text = '', courseId = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`SELECT s.id, s.name, c.name AS course_name, COUNT(g.id) AS exams_taken,
        AVG(g.score*100.0/x.max_score) AS avg_pct, MAX(g.score*100.0/x.max_score) AS best_pct
      FROM students s JOIN grades g ON g.student_id=s.id JOIN exams x ON x.id=g.exam_id JOIN courses c ON c.id=x.course_id
      WHERE s.name LIKE ? AND (?='' OR x.course_id=?) GROUP BY s.id, c.id ORDER BY avg_pct DESC`, like, String(courseId), courseId || 0);
  };

  // ---------- payments ----------
  api['payments.list'] = ({ q: text = '', method = '', from = '', to = '' } = {}) => {
    const like = `%${str(text)}%`;
    return q.all(`SELECT p.*, s.name AS student_name, c.name AS course_name FROM payments p JOIN students s ON s.id=p.student_id
      LEFT JOIN courses c ON c.id=p.course_id
      WHERE (s.name LIKE ? OR IFNULL(c.name,'') LIKE ? OR IFNULL(p.note,'') LIKE ?) AND (?='' OR p.method=?) AND (?='' OR p.paid_at>=?) AND (?='' OR p.paid_at<=?)
      ORDER BY p.paid_at DESC, p.id DESC`, like, like, like, method, method, from, from, to, to);
  };
  api['payments.summary'] = () => {
    const d = new Date(); const month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const total = q.get('SELECT COALESCE(SUM(amount),0) v FROM payments').v;
    const thisMonth = q.get("SELECT COALESCE(SUM(amount),0) v FROM payments WHERE substr(paid_at,1,7)=?", month).v;
    const fees = q.get('SELECT COALESCE(SUM(c.fee),0) v FROM enrollments e JOIN courses c ON c.id=e.course_id').v;
    const owing = q.get(`SELECT COUNT(*) n FROM (SELECT s.id, (SELECT COALESCE(SUM(c.fee),0) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=s.id) f,
      (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.student_id=s.id) p FROM students s) WHERE f>p+0.001`).n;
    return { total, thisMonth, outstanding: Math.max(0, fees - total), owing };
  };
  api['payments.save'] = (p) => {
    if (!p.student_id) bad('Choose a student');
    const amount = num(p.amount, 'Amount'); if (amount <= 0) bad('Amount must be above 0');
    const paidAt = nul(p.paid_at) || ymd(new Date()); if (!isDate(paidAt)) bad('Payment date is not valid');
    if (paidAt > ymd(new Date())) bad('Payment date cannot be in the future');
    const method = p.method || 'Cash';
    if (p.id) { q.run('UPDATE payments SET student_id=?,course_id=?,amount=?,method=?,paid_at=?,note=? WHERE id=?', p.student_id, p.course_id || null, amount, method, paidAt, nul(p.note), p.id); return { id: p.id }; }
    return { id: q.run('INSERT INTO payments(student_id,course_id,amount,method,paid_at,note) VALUES(?,?,?,?,?,?)', p.student_id, p.course_id || null, amount, method, paidAt, nul(p.note)).lastInsertRowid };
  };
  api['payments.remove'] = ({ id }) => { q.run('DELETE FROM payments WHERE id=?', id); return true; };

  // ---------- dashboard ----------
  const pct = (now, prev) => (prev > 0 ? Math.round(((now - prev) / prev) * 100) : now > 0 ? 100 : 0);
  api['dashboard'] = () => {
    const d = new Date();
    const firstThis = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    const students = q.get('SELECT COUNT(*) n FROM students').n;
    const studentsPrev = q.get('SELECT COUNT(*) n FROM students WHERE joined<?', firstThis).n;
    const courses = q.get("SELECT COUNT(*) n FROM courses WHERE status='Active'").n;
    const coursesPrev = q.get("SELECT COUNT(*) n FROM courses WHERE status='Active' AND created_at<?", firstThis).n;
    const teachers = q.get("SELECT COUNT(*) n FROM teachers WHERE status<>'Inactive'").n;
    const teachersPrev = q.get("SELECT COUNT(*) n FROM teachers WHERE status<>'Inactive' AND created_at<?", firstThis).n;
    const today = todayClasses();
    const yWd = (d.getDay() + 6) % 7;
    const yCount = q.get('SELECT COUNT(*) n FROM classes WHERE weekday=?', yWd).n;
    const series = (year) => Array.from({ length: 12 }, (_, i) => {
      const last = ymd(new Date(year, i + 1, 0));
      return q.get('SELECT COUNT(*) n FROM enrollments WHERE enrolled_at<=?', last).n;
    });
    const popular = q.all(`SELECT c.id,c.name,c.icon,c.color,c.capacity,(SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) AS students
      FROM courses c WHERE c.status='Active' ORDER BY students DESC, c.name LIMIT 5`).map((c) => ({ ...c, pct: Math.min(100, Math.round((c.students * 100) / c.capacity)) }));
    const recent = q.all(`SELECT s.id,s.name,s.status,s.joined,(SELECT c.name FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=s.id ORDER BY e.id DESC LIMIT 1) AS course
      FROM students s ORDER BY s.joined DESC, s.id DESC LIMIT 5`);
    return {
      kpis: { students, studentsChange: pct(students, studentsPrev), courses, coursesChange: pct(courses, coursesPrev), teachers, teachersChange: pct(teachers, teachersPrev), todayClasses: today.length, todayChange: pct(today.length, yCount) },
      year: d.getFullYear(), thisYear: series(d.getFullYear()), lastYear: series(d.getFullYear() - 1), month: d.getMonth(),
      popular, recent, today,
    };
  };

  api['notifications'] = () => {
    const items = [];
    const pending = q.get("SELECT COUNT(*) n FROM students WHERE status='Pending'").n;
    if (pending) items.push({ type: 'students', text: `${pending} student(s) waiting for approval`, page: 'students' });
    const owing = api['payments.summary']().owing;
    if (owing) items.push({ type: 'payments', text: `${owing} student(s) have unpaid balances`, page: 'payments' });
    const soon = q.all("SELECT x.title, x.exam_date, c.name FROM exams x JOIN courses c ON c.id=x.course_id WHERE x.exam_date BETWEEN ? AND ? ORDER BY x.exam_date",
      ymd(new Date()), ymd(new Date(Date.now() + 7 * 864e5)));
    soon.forEach((x) => items.push({ type: 'exams', text: `Exam "${x.title}" (${x.name}) on ${x.exam_date}`, page: 'exams' }));
    const full = q.all("SELECT c.name FROM courses c WHERE (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) >= c.capacity");
    full.forEach((c) => items.push({ type: 'courses', text: `${c.name} is full`, page: 'courses' }));
    return items;
  };

  api['search'] = ({ q: text = '' }) => {
    const t = str(text); if (t.length < 2) return [];
    const like = `%${t}%`;
    return [
      ...q.all('SELECT id,name,status AS sub FROM students WHERE name LIKE ? OR IFNULL(email,\'\') LIKE ? OR IFNULL(phone,\'\') LIKE ? LIMIT 6', like, like, like).map((r) => ({ ...r, page: 'students', kind: 'Student' })),
      ...q.all('SELECT id,name,fee AS sub FROM courses WHERE name LIKE ? LIMIT 5', like).map((r) => ({ ...r, page: 'courses', kind: 'Course' })),
      ...q.all('SELECT id,name,subject AS sub FROM teachers WHERE name LIKE ? OR IFNULL(subject,\'\') LIKE ? LIMIT 5', like, like).map((r) => ({ ...r, page: 'teachers', kind: 'Teacher' })),
    ];
  };

  // ---------- reports ----------
  api['reports.summary'] = ({ from = '', to = '' } = {}) => {
    const f = from || '0000-01-01'; const t = to || '9999-12-31';
    const revenueByMonth = q.all("SELECT substr(paid_at,1,7) m, SUM(amount) v, COUNT(*) n FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY m ORDER BY m", f, t);
    const revenueByMethod = q.all('SELECT method, SUM(amount) v FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY method ORDER BY v DESC', f, t);
    const byCourse = q.all(`SELECT c.name, c.color, c.fee, COUNT(DISTINCT e.student_id) AS students,
        COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.course_id=c.id AND p.paid_at BETWEEN ? AND ?),0) AS revenue,
        (SELECT AVG(g.score*100.0/x.max_score) FROM grades g JOIN exams x ON x.id=g.exam_id WHERE x.course_id=c.id) AS avg_pct
      FROM courses c LEFT JOIN enrollments e ON e.course_id=c.id GROUP BY c.id ORDER BY students DESC`, f, t);
    const studentsByStatus = q.all('SELECT status, COUNT(*) n FROM students GROUP BY status');
    const dist = [['90-100', 90, 101], ['80-89', 80, 90], ['70-79', 70, 80], ['60-69', 60, 70], ['<60', -1, 60]].map(([label, lo, hi]) => ({
      label, n: q.get('SELECT COUNT(*) n FROM grades g JOIN exams x ON x.id=g.exam_id WHERE g.score*100.0/x.max_score>=? AND g.score*100.0/x.max_score<?', lo, hi).n }));
    const debtors = api['students.list']({}).filter((s) => s.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 10)
      .map((s) => ({ id: s.id, name: s.name, fees: s.total_fees, paid: s.total_paid, balance: s.balance }));
    const totals = {
      revenue: revenueByMonth.reduce((a, r) => a + r.v, 0),
      payments: revenueByMonth.reduce((a, r) => a + r.n, 0),
      students: q.get('SELECT COUNT(*) n FROM students').n,
      enrollments: q.get('SELECT COUNT(*) n FROM enrollments').n,
    };
    return { totals, revenueByMonth, revenueByMethod, byCourse, studentsByStatus, dist, debtors };
  };

  // ---------- maintenance ----------
  api['db.reset'] = () => { tx(() => { clearAll(); seedDemoData(db); })(); return true; };
  function clearAll() {
    tx(() => { for (const t of ['grades', 'payments', 'exams', 'classes', 'enrollments', 'students', 'courses', 'teachers']) q.run(`DELETE FROM ${t}`); q.run("DELETE FROM sqlite_sequence WHERE name<>'users'"); })();
  }
  api['db.clear'] = () => { clearAll(); return true; };
  api['db.stats'] = () => Object.fromEntries(['students', 'courses', 'teachers', 'classes', 'exams', 'grades', 'payments'].map((t) => [t, q.get(`SELECT COUNT(*) n FROM ${t}`).n]));

  return api;
}

/** Methods that change data. Everything else is read-only. */
export const WRITE_METHODS = /\.(save|remove|set)$|^db\./;
export const DELETE_METHODS = /\.remove$/;
export const ADMIN_METHODS = /^db\./;

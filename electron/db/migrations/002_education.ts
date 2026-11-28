/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- demo-data generator; plain loose code, covered by tests/edu.test.ts
import type Database from 'better-sqlite3';
import type { Migration } from '../migrations';

const SCHEMA = `
CREATE TABLE teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  subject TEXT,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','On leave','Inactive')),
  created_at TEXT NOT NULL DEFAULT (date('now'))
);
CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'book',
  color TEXT NOT NULL DEFAULT '#2563eb',
  teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
  fee REAL NOT NULL DEFAULT 0 CHECK (fee >= 0),
  capacity INTEGER NOT NULL DEFAULT 30 CHECK (capacity > 0),
  duration_weeks INTEGER NOT NULL DEFAULT 12,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Inactive')),
  created_at TEXT NOT NULL DEFAULT (date('now'))
);
CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  gender TEXT,
  birth_date TEXT,
  guardian TEXT,
  address TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Pending','Inactive')),
  joined TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at TEXT NOT NULL DEFAULT (date('now')),
  UNIQUE (student_id, course_id)
);
CREATE TABLE classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
  room TEXT NOT NULL,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  CHECK (end_time > start_time)
);
CREATE TABLE exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  max_score REAL NOT NULL DEFAULT 100 CHECK (max_score > 0),
  notes TEXT
);
CREATE TABLE grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score REAL NOT NULL CHECK (score >= 0),
  UNIQUE (exam_id, student_id)
);
CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'Cash' CHECK (method IN ('Cash','Card','Bank transfer','Mobile wallet')),
  paid_at TEXT NOT NULL DEFAULT (date('now')),
  note TEXT
);
CREATE INDEX idx_enr_student ON enrollments(student_id);
CREATE INDEX idx_enr_course ON enrollments(course_id);
CREATE INDEX idx_pay_student ON payments(student_id);
CREATE INDEX idx_pay_date ON payments(paid_at);
CREATE INDEX idx_cls_day ON classes(weekday);
CREATE INDEX idx_grade_exam ON grades(exam_id);
`;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const m002: Migration = {
  id: 2,
  name: 'education center schema and demo data',
  up(db) {
    db.exec(SCHEMA);
    const st = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
    st.run('companyName', 'EduCenter');
    st.run('currency', 'EGP');
    st.run('receiptFooter', 'Thank you for choosing EduCenter');
    seedDemoData(db);
  }
};

// ---------- demo data ----------
export function seedDemoData(db: Database.Database): void {
  let s = 20260305; // deterministic PRNG
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const range = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const now = new Date();
  const daysAgo = (n) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  const firstNames = ['Omar', 'Sara', 'Youssef', 'Layla', 'Karim', 'Mona', 'Hassan', 'Nour', 'Ali', 'Salma', 'Mahmoud', 'Heba', 'Tarek', 'Dina', 'Mostafa', 'Farida', 'Khaled', 'Rana', 'Ibrahim', 'Yasmin', 'Adel', 'Reem', 'Ziad', 'Malak', 'Hady', 'Jana', 'Amr', 'Aya', 'Mazen', 'Lina'];
  const lastNames = ['Khaled', 'Ahmed', 'Ali', 'Hassan', 'Tarek', 'Mansour', 'Saleh', 'Ibrahim', 'Farouk', 'Nasser', 'Fathy', 'Gamal', 'Zaki', 'Helmy', 'Samir', 'Adel', 'Hussein', 'Fouad', 'Barakat', 'Sharaf'];
  const teachers = [['Dr. Mariam Fawzy', 'English'], ['Eng. Hossam Adel', 'Computer Science'], ['Mr. Walid Samir', 'Mathematics'], ['Ms. Noha Ezzat', 'Graphic Design'], ['Dr. Tamer Lotfy', 'Business'], ['Ms. Rasha Anwar', 'Science'],
    ['Mr. Sherif Hegazy', 'Arabic'], ['Ms. Dalia Younes', 'French'], ['Mr. Karim Soliman', 'Physics'], ['Ms. Amira Badr', 'Chemistry'], ['Mr. Osama Refaat', 'Accounting'], ['Ms. Hala Mourad', 'Art']];
  const courses = [['English Language', 'flag', '#ef4444', 0, 850, 50], ['Computer Science', 'laptop', '#2563eb', 1, 1200, 50], ['Mathematics', 'calc', '#14b8a6', 2, 700, 45], ['Graphic Design', 'palette', '#f59e0b', 3, 1100, 45],
    ['Business Administration', 'briefcase', '#7c3aed', 4, 1300, 60], ['General Science', 'flask', '#10b981', 5, 650, 40], ['Arabic Language', 'book', '#0ea5e9', 6, 500, 40], ['French Language', 'flag', '#6366f1', 7, 800, 30],
    ['Physics', 'atom', '#f97316', 8, 750, 35], ['Chemistry', 'flask', '#22c55e', 9, 750, 35], ['Accounting', 'calc', '#a855f7', 10, 950, 35], ['Art & Drawing', 'palette', '#ec4899', 11, 600, 30],
    ['Web Development', 'laptop', '#0891b2', 1, 1500, 30], ['Data Analysis', 'chart', '#4f46e5', 1, 1400, 28], ['IELTS Preparation', 'flag', '#dc2626', 0, 1600, 25], ['Digital Marketing', 'briefcase', '#d946ef', 4, 1250, 30],
    ['Photography', 'palette', '#84cc16', 3, 900, 20], ['Public Speaking', 'book', '#eab308', 6, 450, 25]];
  const rooms = ['101', '102', '103', '201', '202', '203', '301', 'Lab A', 'Lab B', 'Studio'];
  const run = db.transaction(() => {
    const insT = db.prepare('INSERT INTO teachers(name,email,phone,subject,status,created_at) VALUES(?,?,?,?,?,?)');
    teachers.forEach((t, i) => insT.run(t[0], `${t[0].toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@educenter.local`, `+20 10${range(10000000, 99999999)}`, t[1], i === 11 ? 'On leave' : 'Active', daysAgo(i < 10 ? range(60, 400) : range(3, 20))));
    const insC = db.prepare('INSERT INTO courses(name,icon,color,teacher_id,fee,capacity,duration_weeks,description,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
    courses.forEach((c, i) => insC.run(c[0], c[1], c[2], c[3] + 1, c[4], c[5], pick([8, 10, 12, 16]), `${c[0]} course with weekly sessions, assignments and a final exam.`, 'Active', daysAgo(i < 16 ? range(60, 400) : range(3, 20))));
    // classes: every day has sessions; Saturday..Thursday busy
    const insK = db.prepare('INSERT INTO classes(course_id,teacher_id,room,weekday,start_time,end_time) VALUES(?,?,?,?,?,?)');
    const slots = [['09:00', '10:30'], ['11:00', '12:30'], ['14:00', '15:30'], ['16:00', '17:30'], ['18:00', '19:30']];
    const tBusy = new Set(); const rBusy = new Set();
    let ci = 0;
    for (let wd = 0; wd < 7; wd++) {
      const n = wd === 5 ? 3 : 6; // Friday lighter
      for (let i = 0; i < n; i++) {
        const course = courses[ci % courses.length]; ci++;
        const slot = slots[i % slots.length]; const tid = course[3] + 1; const room = rooms[(ci * 3) % rooms.length];
        const tk = `${wd}|${slot[0]}|${tid}`; const rk = `${wd}|${slot[0]}|${room}`;
        if (tBusy.has(tk) || rBusy.has(rk)) continue;
        tBusy.add(tk); rBusy.add(rk);
        insK.run(ci % courses.length + 1 > courses.length ? 1 : (courses.indexOf(course) + 1), tid, room, wd, slot[0], slot[1]);
      }
    }
    // students
    const insS = db.prepare('INSERT INTO students(name,email,phone,gender,birth_date,guardian,address,status,joined) VALUES(?,?,?,?,?,?,?,?,?)');
    const insE = db.prepare('INSERT OR IGNORE INTO enrollments(student_id,course_id,enrolled_at) VALUES(?,?,?)');
    const courseCount = new Array(courses.length + 1).fill(0);
    const weights = courses.map((c, i) => (i < 5 ? 5 : i < 9 ? 3 : 1));
    const wsum = weights.reduce((a, b) => a + b, 0);
    const pickCourse = () => { let r = rnd() * wsum; for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i + 1; } return 1; };
    const used = new Set();
    for (let i = 0; i < 248; i++) {
      let name; do { name = `${pick(firstNames)} ${pick(lastNames)}`; } while (used.has(name) && used.size < 500 && rnd() < 0.9);
      const dup = used.has(name); used.add(name);
      const joinedAgo = i < 5 ? i + 1 : i < 12 ? range(1, 6) : range(7, 600);
      const joined = daysAgo(i === 4 ? 12 : joinedAgo);
      const status = i === 4 ? 'Pending' : rnd() < 0.06 ? 'Pending' : rnd() < 0.05 ? 'Inactive' : 'Active';
      const email = `${name.toLowerCase().replace(/ /g, '.')}${dup ? i : ''}@mail.local`;
      const id = insS.run(name, email, `+20 11${range(10000000, 99999999)}`, ['Male', 'Female'][i % 2], daysAgo(range(5800, 9000)), `${pick(firstNames)} ${name.split(' ')[1]}`, `${range(1, 90)} ${pick(['Nile St', 'Tahrir Sq', 'Gamal Abdel Nasser St', 'Al Horreya Rd'])}`, status, joined).lastInsertRowid;
      const k = rnd() < 0.7 ? 1 : rnd() < 0.85 ? 2 : 3;
      for (let j = 0; j < k; j++) { const c = pickCourse(); if (courseCount[c] < courses[c - 1][5]) { insE.run(id, c, joined); courseCount[c]++; } }
    }
    // payments
    const enr = db.prepare('SELECT e.student_id, e.course_id, e.enrolled_at, c.fee FROM enrollments e JOIN courses c ON c.id=e.course_id').all();
    const insP = db.prepare('INSERT INTO payments(student_id,course_id,amount,method,paid_at,note) VALUES(?,?,?,?,?,?)');
    const methods = ['Cash', 'Cash', 'Card', 'Bank transfer', 'Mobile wallet'];
    const todayStr = ymd(now);
    for (const e of enr) {
      const r = rnd();
      if (r < 0.18) continue; // unpaid
      const parts = r < 0.6 ? 1 : 2;
      const full = r >= 0.45 ? e.fee : Math.round(e.fee * 0.5);
      for (let p = 0; p < parts; p++) {
        let date = ymd(new Date(Date.parse(e.enrolled_at) + p * 30 * 864e5));
        if (date > todayStr) date = todayStr;
        insP.run(e.student_id, e.course_id, parts === 2 ? Math.round(full / 2) : full, pick(methods), date, p === 0 ? 'Tuition' : 'Installment');
      }
    }
    // exams + grades
    const insX = db.prepare('INSERT INTO exams(course_id,title,exam_date,max_score) VALUES(?,?,?,?)');
    const insG = db.prepare('INSERT OR IGNORE INTO grades(exam_id,student_id,score) VALUES(?,?,?)');
    courses.forEach((c, i) => {
      const cid = i + 1;
      const students = db.prepare('SELECT student_id FROM enrollments WHERE course_id=?').all(cid);
      [['Midterm Exam', -40 - i, 100], ['Quiz 1', -20 - i, 20], ['Final Exam', i < 6 ? 2 + i : 20 + i, 100]].forEach(([title, off, max]) => {
        const date = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + off));
        const xid = insX.run(cid, `${c[0]} - ${title}`, date, max).lastInsertRowid;
        if (off < 0) students.forEach((st) => { if (rnd() < 0.95) insG.run(xid, st.student_id, Math.round(max * Math.min(1, Math.max(0.3, 0.55 + rnd() * 0.45)) * 10) / 10); });
      });
    });
  });
  run();
}


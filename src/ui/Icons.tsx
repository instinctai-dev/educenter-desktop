import { Atom, BarChart3, BookOpen, Briefcase, Calculator, FlaskConical, Flag, Laptop, Palette, type LucideIcon } from 'lucide-react';

export const COURSE_ICONS: Record<string, LucideIcon> = { book: BookOpen, flag: Flag, laptop: Laptop, calc: Calculator, palette: Palette, briefcase: Briefcase, flask: FlaskConical, atom: Atom, chart: BarChart3 };

export function CourseIcon({ icon, color, size = 38 }: { icon: string; color: string; size?: number }) {
  const I = COURSE_ICONS[icon] ?? BookOpen;
  return <span className="course-ico" style={{ width: size, height: size, background: color }}><I size={size * 0.55} color="#fff" /></span>;
}

const PALETTE = ['#2563eb', '#0ea5e9', '#14b8a6', '#f59e0b', '#7c3aed', '#ec4899', '#ef4444', '#10b981'];
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const init = name.replace(/^(Dr|Eng|Mr|Ms)\.\s*/i, '').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return <span className="avatar-sm" style={{ width: size, height: size, background: PALETTE[h % PALETTE.length], fontSize: size * 0.4 }}>{init}</span>;
}

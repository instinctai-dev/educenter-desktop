import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ListQuery } from '../../shared/types';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { edu, pageRows } from '../lib/edu';
import { DataTable, type Column } from './DataTable';
import { ExportButton } from './ExportButton';
import { Modal } from './Modal';
import { Field, SelectInput, TextArea, TextInput } from './Form';
import { useToast } from './Toast';

export interface FieldDef {
  key: string; label: string;
  type?: 'text' | 'number' | 'date' | 'time' | 'email' | 'select' | 'textarea' | 'color' | 'multicheck';
  options?: { value: string; label: string }[];
  full?: boolean; step?: string; min?: string; required?: boolean; disabled?: boolean;
}
export type Form = Record<string, unknown>;

export interface FilterDef { key: string; label: string; options: { value: string; label: string }[] }

interface Props<T extends { id: number }> {
  title: string;
  newLabel: string;
  editLabel: string;
  /** Domain API namespace, e.g. "students" -> students.list / students.save / students.remove */
  ns: string;
  columns: Column<T>[];
  fields: FieldDef[];
  blank: Form;
  toForm?: (row: T) => Promise<Form> | Form;
  toPayload?: (form: Form, id?: number) => Form;
  filters?: FilterDef[];
  exportCols?: { key: string; label: string }[];
  extraActions?: (row: T, reload: () => void) => ReactNode;
  headerExtra?: ReactNode;
  above?: ReactNode;
  canDelete?: boolean;
  reloadKey?: number;
  onSaved?: () => void;
  /** Extra args merged into the list call. */
  listArgs?: Record<string, unknown>;
}

/** Generic list + create/edit/delete screen backed by the education API. */
export function CrudPage<T extends { id: number }>(p: Props<T>) {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager');
  const canDelete = hasRole('admin') && p.canDelete !== false;
  const [reload, setReload] = useState(0);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});
  const bump = () => { setReload((n) => n + 1); window.dispatchEvent(new Event('edu:changed')); p.onSaved?.(); };

  // Quick actions elsewhere open this screen with ?new=1
  useEffect(() => {
    if (params.get('new') && canWrite) {
      setError(''); setEditing({ form: p.blank });
      const n = new URLSearchParams(params); n.delete('new'); setParams(n, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const list = async (q: ListQuery) => {
    const rows = await edu<T[]>(`${p.ns}.list`, { ...p.listArgs, ...q.filters, q: q.search });
    return pageRows(rows, q);
  };
  const save = async () => {
    if (!editing) return;
    for (const f of p.fields) {
      const v = editing.form[f.key];
      if (f.required && (v === undefined || v === null || String(v).trim() === '')) { setError(`${f.label}: ${t('common.required')}`); return; }
    }
    try {
      const payload = p.toPayload ? p.toPayload(editing.form, editing.id) : { ...editing.form, id: editing.id };
      await edu(`${p.ns}.save`, editing.id ? { ...payload, id: editing.id } : payload);
      toast.push(t('common.saved'), 'success'); setEditing(null); setError(''); bump();
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: T) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try { await edu(`${p.ns}.remove`, { id: r.id }); toast.push(t('common.deleted'), 'success'); bump(); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => {
    const rows = (await edu<T[]>(`${p.ns}.list`, { ...p.listArgs, ...query.current.filters, q: query.current.search })) as unknown as Record<string, unknown>[];
    const cols = p.exportCols ?? p.columns.map((c) => ({ key: c.key, label: c.header }));
    return { title: p.title, columns: cols, rows };
  };
  const setField = (k: string, v: unknown) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));
  const openEdit = async (r: T) => { setError(''); setEditing({ id: r.id, form: p.toForm ? await p.toForm(r) : { ...(r as unknown as Form) } }); };

  return (
    <>
      <div className="page-head">
        <h1>{p.title}</h1>
        <div className="toolbar">
          {p.headerExtra}
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: p.blank }); }}>+ {p.newLabel}</button>}
        </div>
      </div>
      {p.above}
      <DataTable<T> columns={p.columns} fetch={list} reloadKey={reload + (p.reloadKey ?? 0)} initialSearch={params.get('q') ?? ''} filters={filters}
        onQueryChange={(q) => { query.current = q; }}
        toolbar={p.filters?.map((f) => (
          <select key={f.key} className="select" style={{ width: 'auto' }} value={filters[f.key] ?? ''} aria-label={f.label}
            onChange={(e) => setFilters((o) => ({ ...o, [f.key]: e.target.value }))}>
            <option value="">{f.label}: {t('common.all')}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            {p.extraActions?.(r, bump)}
            {canWrite && <button className="btn sm" onClick={() => void openEdit(r)}>{t('common.edit')}</button>}
            {canDelete && <button className="btn sm danger" onClick={() => void remove(r)}>{t('common.delete')}</button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? p.editLabel : p.newLabel} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-grid">
            {p.fields.map((f) => {
              const v = editing.form[f.key];
              const cls = f.full || f.type === 'textarea' || f.type === 'multicheck' ? 'span-2' : '';
              if (f.type === 'select') return <div key={f.key} className={cls}><SelectInput label={f.label} value={String(v ?? '')} disabled={f.disabled} onChange={(e) => setField(f.key, e.target.value)} options={f.options ?? []} /></div>;
              if (f.type === 'textarea') return <div key={f.key} className={cls}><TextArea label={f.label} value={String(v ?? '')} onChange={(e) => setField(f.key, e.target.value)} /></div>;
              if (f.type === 'multicheck') {
                const sel = new Set((v as string[] | undefined) ?? []);
                return (
                  <div key={f.key} className={cls}>
                    <Field label={f.label}>
                      <div className="checks">{(f.options ?? []).map((o) => (
                        <label key={o.value}><input type="checkbox" checked={sel.has(o.value)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(o.value); else n.delete(o.value); setField(f.key, [...n]); }} /> {o.label}</label>
                      ))}</div>
                    </Field>
                  </div>
                );
              }
              return <div key={f.key} className={cls}><TextInput label={f.label} type={f.type === 'color' ? 'color' : f.type ?? 'text'} step={f.step} min={f.min} disabled={f.disabled} value={String(v ?? '')} onChange={(e) => setField(f.key, e.target.value)} /></div>;
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
export type { Key };

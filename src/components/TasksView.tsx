import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, X } from 'lucide-react';
import { colorForSubject } from '../lib/icsParser';
import type { CourseEvent, HomeworkTask } from '../types';

interface TasksViewProps {
  tasks: HomeworkTask[];
  events: CourseEvent[];
  prefillSubject?: { code: string; title: string; colorHex: string } | null;
  onClearPrefill: () => void;
  onAddTask: (task: Omit<HomeworkTask, 'id' | 'createdAt' | 'completed'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export function TasksView({
  tasks,
  events,
  prefillSubject,
  onClearPrefill,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}: TasksViewProps) {
  const [filter, setFilter] = useState<'pending' | 'done'>('pending');
  const [title, setTitle] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');
  const dialogRef = useRef<HTMLDialogElement>(null);

  const subjects = useMemo(() => {
    const map = new Map<string, { code: string; title: string; colorHex: string }>();
    for (const ev of events) {
      if (!map.has(ev.subjectCode)) {
        map.set(ev.subjectCode, {
          code: ev.subjectCode,
          title: ev.subjectTitle,
          colorHex: ev.colorHex,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [events]);

  useEffect(() => {
    if (prefillSubject) {
      setSubjectCode(prefillSubject.code);
      dialogRef.current?.showModal();
    }
  }, [prefillSubject]);

  const filteredTasks = tasks.filter((t) => (filter === 'done' ? t.completed : !t.completed));

  const openNewModal = () => {
    if (!subjectCode && subjects.length > 0) {
      setSubjectCode(subjects[0].code);
    }
    dialogRef.current?.showModal();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const found = subjects.find((s) => s.code === subjectCode);
    const code = found?.code || subjectCode || 'GÉNÉRAL';
    onAddTask({
      title: title.trim(),
      subjectCode: code,
      subjectTitle: found?.title || code,
      colorHex: found?.colorHex || colorForSubject(code),
      dueDate,
      priority,
    });
    setTitle('');
    setPriority('normal');
    dialogRef.current?.close();
    onClearPrefill();
  };

  return (
    <div style={{ padding: 'calc(14px + env(safe-area-inset-top, 0px)) 14px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>Tâches</h1>
        <button type="button" className="btn-accent" onClick={openNewModal} style={{ padding: '8px 14px', fontSize: '13px', borderRadius: '999px' }}>
          <Plus size={16} /> Ajouter
        </button>
      </div>

      <div className="ios-card" style={{ padding: '4px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', borderRadius: '999px' }}>
        <button
          type="button"
          onClick={() => setFilter('pending')}
          style={{
            border: 'none',
            borderRadius: '999px',
            padding: '8px 12px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: filter === 'pending' ? 'var(--accent)' : 'transparent',
            color: filter === 'pending' ? '#fff' : 'var(--text-secondary)',
          }}
        >
          À faire ({tasks.filter((t) => !t.completed).length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('done')}
          style={{
            border: 'none',
            borderRadius: '999px',
            padding: '8px 12px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: filter === 'done' ? 'var(--accent)' : 'transparent',
            color: filter === 'done' ? '#fff' : 'var(--text-secondary)',
          }}
        >
          Terminées ({tasks.filter((t) => t.completed).length})
        </button>
      </div>

      {filteredTasks.length > 0 ? (
        <div className="ios-card" style={{ overflow: 'hidden' }}>
          {filteredTasks.map((task, idx) => (
            <div
              key={task.id}
              style={{
                padding: '13px 15px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                opacity: task.completed ? 0.6 : 1,
                borderBottom: idx < filteredTasks.length - 1 ? '1px solid var(--border-subtle)' : undefined,
              }}
            >
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                aria-label={task.completed ? 'Marquer comme à faire' : 'Marquer comme terminée'}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  cursor: 'pointer',
                  color: task.completed ? task.colorHex : 'var(--text-muted)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {task.completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
              </button>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '15px', fontWeight: 700, textDecoration: task.completed ? 'line-through' : 'none' }}>
                  {task.title}
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ color: task.colorHex, fontWeight: 700 }}>{task.subjectCode}</span>
                  <span>· Pour le {task.dueDate}</span>
                  {task.priority === 'urgent' && (
                    <span style={{ color: '#dc2626', fontWeight: 700 }}>· Urgent</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                aria-label="Supprimer la tâche"
                style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="ios-card" style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {filter === 'pending' ? 'Aucune tâche en attente ✨' : 'Aucune tâche terminée.'}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="papillon-dialog"
        aria-labelledby="add-task-title"
        onClose={() => {
          onClearPrefill();
        }}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1 id="add-task-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Nouvelle tâche
            </h1>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fermer"
              className="circle-btn"
              style={{ width: '32px', height: '32px' }}
            >
              <X size={16} />
            </button>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
            Intitulé
            <input
              className="ios-input"
              type="text"
              required
              autoFocus
              placeholder="Ex: Rendre TP VLANs, Réviser DS..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
            Matière (ADE)
            <select
              className="ios-select"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
            >
              {subjects.length > 0 ? (
                subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.title}
                  </option>
                ))
              ) : (
                <option value="GÉNÉRAL">Général</option>
              )}
            </select>
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
              Échéance
              <input className="ios-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
              Priorité
              <select className="ios-select" value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'urgent')}>
                <option value="normal">Normale</option>
                <option value="urgent">Urgente</option>
              </select>
            </label>
          </div>

          <button type="submit" className="btn-accent" style={{ marginTop: '4px' }}>
            Enregistrer
          </button>
        </form>
      </dialog>
    </div>
  );
}

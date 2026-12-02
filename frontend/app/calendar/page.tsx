'use client';

import { useState, useMemo, useEffect, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageHeader } from '@/components/dashboard/page-header';
import { PriorityBadge } from '@/components/dashboard/badges';
import { cn } from '@/lib/utils';
import type { Task, TaskStatus, TaskPriority } from '@/lib/mock-data';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type BackendProject = {
  id: string;
  name: string;
  workspaceId: string;
};

type NewTaskDraft = {
  title: string;
  description: string;
  projectId: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
};

const priorityDot: Record<string, string> = {
  low: 'bg-slate-400',
  medium: 'bg-sky-500',
  high: 'bg-orange-500',
  urgent: 'bg-rose-500',
};

function isoKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CalendarPage() {
  const today = new Date();
  const [current, setCurrent] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedKey, setSelectedKey] = useState<string>(() => isoKey(new Date()));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<BackendProject[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState('');
  const [draft, setDraft] = useState<NewTaskDraft>({
    title: '',
    description: '',
    projectId: '',
    dueDate: isoKey(new Date()),
    status: 'todo',
    priority: 'medium',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadCalendarTasks() {
      setLoading(true);
      setLoadError('');

      try {
        const workspaceResponse = await fetch('/api/workspaces', {
          cache: 'no-store',
        });
        const workspaceResult = await workspaceResponse.json();

        if (!workspaceResponse.ok || !Array.isArray(workspaceResult.data)) {
          throw new Error(workspaceResult.message || 'Could not load workspaces.');
        }

        const workspaceIds = workspaceResult.data.map(
          (workspace: { id: string }) => workspace.id,
        );

        const projectResults = await Promise.all(
          workspaceIds.map(async (workspaceId: string) => {
            const response = await fetch(
              `/api/projects?workspaceId=${encodeURIComponent(workspaceId)}`,
              { cache: 'no-store' },
            );
            const result = await response.json();

            if (!response.ok || !Array.isArray(result.data)) {
              throw new Error(result.message || 'Could not load projects.');
            }

            return result.data as {
              id: string;
              name: string;
              workspaceId: string;
            }[];
          }),
        );

        const projects = projectResults.flat();

        if (!cancelled) {
          setProjects(projects);
        }

        const taskResults = await Promise.all(
          projects.map(async (project) => {
            const response = await fetch(
              `/api/tasks?projectId=${encodeURIComponent(project.id)}`,
              { cache: 'no-store' },
            );
            const result = await response.json();

            if (!response.ok || !Array.isArray(result.data)) {
              throw new Error(result.message || 'Could not load tasks.');
            }

            return (result.data as Task[]).map((task) => ({
              ...task,
              project: project.name,
              projectId: project.id,
            }));
          }),
        );

        if (!cancelled) {
          setTasks(taskResults.flat());
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : 'Could not load calendar tasks.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCalendarTasks();

    return () => {
      cancelled = true;
    };
  }, []);

  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};

    for (const task of tasks) {
      if (!task.dueDateISO) continue;

      const dateKey = task.dueDateISO.slice(0, 10);
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(task);
    }

    return map;
  }, [tasks]);

  const year = current.getFullYear();
  const month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: { date: Date; currentMonth: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), currentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), currentMonth: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: new Date(year, month + 1, cells.length - firstDay - daysInMonth + 1), currentMonth: false });
  }

  const prevMonth = () => setCurrent(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrent(new Date(year, month + 1, 1));

  const selectedTasks = tasksByDate[selectedKey] ?? [];
  const selectedDate = new Date(selectedKey + 'T00:00:00');

  const openCreateModal = () => {
    setCreateError('');
    setDraft({
      title: '',
      description: '',
      projectId: projects[0]?.id ?? '',
      dueDate: selectedKey,
      status: 'todo',
      priority: 'medium',
    });
    setCreateModalOpen(true);
  };

  const handleCreateTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError('');

    const title = draft.title.trim();

    if (title.length < 2 || title.length > 150) {
      setCreateError('Task title must be between 2 and 150 characters.');
      return;
    }

    if (!draft.projectId) {
      setCreateError('Please select a project.');
      return;
    }

    if (!draft.dueDate) {
      setCreateError('Please select a due date.');
      return;
    }

    const selectedProject = projects.find(
      (project) => project.id === draft.projectId,
    );

    if (!selectedProject) {
      setCreateError('Selected project is not available. Please refresh.');
      return;
    }

    setSaving(true);

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: draft.description.trim(),
          projectId: draft.projectId,
          dueDate: `${draft.dueDate}T00:00:00.000Z`,
          status: draft.status,
          priority: draft.priority,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data) {
        const validationDetails = Array.isArray(result.errors)
          ? result.errors
              .map((item: { field?: string; message?: string }) =>
                `${item.field || 'Field'}: ${item.message || 'Invalid value'}`
              )
              .join(' | ')
          : '';

        throw new Error(
          [result.message || 'Could not create task.', validationDetails]
            .filter(Boolean)
            .join(' — ')
        );
      }

      const createdTask = result.data as Task;

      setTasks((previous) => [
        {
          ...createdTask,
          project: selectedProject.name,
          projectId: selectedProject.id,
        },
        ...previous,
      ]);

      const taskDate = new Date(`${draft.dueDate}T00:00:00`);
      setCurrent(new Date(taskDate.getFullYear(), taskDate.getMonth(), 1));
      setSelectedKey(draft.dueDate);
      setCreateModalOpen(false);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : 'Could not create task.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader
          title="Calendar"
          description="See your tasks and deadlines across the month"
          breadcrumb={['Home', 'Calendar']}
          actions={
            <button
              type="button"
              onClick={openCreateModal}
              disabled={loading || projects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              New Event
            </button>
          }
        />

        {createModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) {
                setCreateModalOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="calendar-create-title"
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl"
            >
              <div className="mb-5">
                <h2 id="calendar-create-title" className="text-lg font-semibold text-foreground">
                  Create New Task
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a task to your project calendar.
                </p>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-4">
                {createError && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    {createError}
                  </div>
                )}

                <div>
                  <label htmlFor="calendar-task-title" className="mb-1.5 block text-sm font-medium">
                    Task Title
                  </label>
                  <input
                    id="calendar-task-title"
                    required
                    minLength={2}
                    maxLength={150}
                    value={draft.title}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                    placeholder="e.g. Complete dashboard design"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <label htmlFor="calendar-task-description" className="mb-1.5 block text-sm font-medium">
                    Description
                  </label>
                  <textarea
                    id="calendar-task-description"
                    maxLength={500}
                    rows={3}
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                    placeholder="Add task details..."
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <label htmlFor="calendar-task-project" className="mb-1.5 block text-sm font-medium">
                    Project
                  </label>
                  <select
                    id="calendar-task-project"
                    required
                    value={draft.projectId}
                    onChange={(event) => setDraft({ ...draft, projectId: event.target.value })}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="">Select a project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="calendar-task-date" className="mb-1.5 block text-sm font-medium">
                      Due Date
                    </label>
                    <input
                      id="calendar-task-date"
                      type="date"
                      required
                      value={draft.dueDate}
                      onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="calendar-task-priority" className="mb-1.5 block text-sm font-medium">
                      Priority
                    </label>
                    <select
                      id="calendar-task-priority"
                      value={draft.priority}
                      onChange={(event) => setDraft({ ...draft, priority: event.target.value as TaskPriority })}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="calendar-task-status" className="mb-1.5 block text-sm font-medium">
                    Status
                  </label>
                  <select
                    id="calendar-task-status"
                    value={draft.status}
                    onChange={(event) => setDraft({ ...draft, status: event.target.value as TaskStatus })}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="todo">To Do</option>
                    <option value="in-progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 border-t border-border pt-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setCreateModalOpen(false)}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || projects.length === 0}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? 'Creating...' : 'Create Task'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {loading && (
          <p className="text-sm text-muted-foreground">Loading calendar tasks...</p>
        )}

        {loadError && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {loadError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Calendar grid */}
          <div className="lg:col-span-2">
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6" style={{ animation: 'fade-in 0.4s ease-out' }}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  {MONTHS[month]} {year}
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    onClick={prevMonth}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => {
                      setCurrent(new Date(today.getFullYear(), today.getMonth(), 1));
                      setSelectedKey(isoKey(new Date()));
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    Today
                  </button>
                  <button
                    onClick={nextMonth}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {day}
                  </div>
                ))}
                {cells.map((cell, i) => {
                  const key = isoKey(cell.date);
                  const cellTasks = tasksByDate[key] ?? [];
                  const isToday = isoKey(today) === key;
                  const isSelected = selectedKey === key;
                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedKey(key)}
                      className={cn(
                        'flex min-h-[64px] flex-col rounded-lg border p-1.5 text-left transition-all sm:min-h-[80px]',
                        cell.currentMonth ? 'border-border bg-background' : 'border-transparent bg-muted/20 text-muted-foreground',
                        isSelected && 'border-primary ring-1 ring-primary/30',
                        !isSelected && cell.currentMonth && 'hover:border-primary/30 hover:bg-muted/30',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                          isToday && cell.currentMonth && 'bg-primary text-primary-foreground',
                          !isToday && cell.currentMonth && 'text-foreground',
                          !cell.currentMonth && 'text-muted-foreground/60',
                        )}
                      >
                        {cell.date.getDate()}
                      </span>
                      <div className="mt-1 flex flex-wrap gap-0.5">
                        {cellTasks.slice(0, 3).map((t) => (
                          <span
                            key={t.id}
                            className={cn('h-1.5 w-1.5 rounded-full', priorityDot[t.priority])}
                            title={t.title}
                          />
                        ))}
                        {cellTasks.length > 3 && (
                          <span className="text-[9px] font-medium text-muted-foreground">+{cellTasks.length - 3}</span>
                        )}
                      </div>
                      {cellTasks.length > 0 && cell.currentMonth && (
                        <div className="mt-1 hidden sm:block">
                          <p className="truncate text-[10px] text-muted-foreground">{cellTasks[0].title}</p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected day tasks */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm" style={{ animation: 'fade-in 0.4s ease-out 0.1s both' }}>
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">
                  {MONTHS[selectedDate.getMonth()]} {selectedDate.getDate()}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {selectedTasks.length} task{selectedTasks.length !== 1 ? 's' : ''} due
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {selectedTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className={cn('text-sm font-medium text-foreground', task.status === 'done' && 'text-muted-foreground line-through')}>
                      {task.title}
                    </p>
                    <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', priorityDot[task.priority])} />
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{task.project}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <PriorityBadge priority={task.priority} />
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500 text-[9px] font-semibold text-white">
                      {task.assignee.initials}
                    </div>
                  </div>
                </div>
              ))}
              {selectedTasks.length === 0 && (
                <div className="rounded-lg border border-dashed border-border py-10 text-center">
                  <CalendarDays className="mx-auto h-8 w-8 text-muted-foreground/40" />
                  <p className="mt-2 text-sm text-muted-foreground">No tasks due this day</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

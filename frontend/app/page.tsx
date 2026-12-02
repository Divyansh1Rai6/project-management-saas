"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderKanban, TrendingUp } from "lucide-react";
import { DashboardShell, DashboardGreeting } from "@/components/dashboard/dashboard-shell";
import { TaskItem } from "@/components/dashboard/task-item";
import { ProductivityChart } from "@/components/dashboard/productivity-chart";
import type { Task, TaskStatus, TaskPriority } from "@/lib/mock-data";

type Workspace = { id: string; name: string };

type Project = {
  id: string;
  name: string;
  description: string;
  status: string;
  workspaceId: string;
};

type ApiTask = Task & {
  projectId: string;
  dueDateISO?: string;
};

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<ApiTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const workspaceResponse = await fetch("/api/workspaces", {
          cache: "no-store",
        });
        const workspaceResult = await workspaceResponse.json();

        if (!workspaceResponse.ok || !workspaceResult.success) {
          throw new Error(workspaceResult.message || "Unable to load workspaces.");
        }

        const workspaces: Workspace[] = workspaceResult.data ?? [];

        const projectGroups = await Promise.all(
          workspaces.map(async (workspace) => {
            const response = await fetch(
              `/api/projects?workspaceId=${encodeURIComponent(workspace.id)}`,
              { cache: "no-store" },
            );
            const result = await response.json();

            if (!response.ok || !result.success) {
              throw new Error(result.message || "Unable to load projects.");
            }

            return (result.data ?? []).map((project: Project) => ({
              ...project,
              workspaceName: workspace.name,
            }));
          }),
        );

        const allProjects = projectGroups.flat();

        const taskGroups = await Promise.all(
          allProjects.map(async (project) => {
            const response = await fetch(
              `/api/tasks?projectId=${encodeURIComponent(project.id)}`,
              { cache: "no-store" },
            );
            const result = await response.json();

            if (!response.ok || !result.success) {
              throw new Error(result.message || "Unable to load tasks.");
            }

            return (result.data ?? []).map((task: ApiTask) => ({
              ...task,
              project: project.name,
              status: task.status as TaskStatus,
              priority: task.priority as TaskPriority,
            }));
          }),
        );

        if (!cancelled) {
          setProjects(allProjects);
          setTasks(taskGroups.flat());
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load dashboard.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const completedTasks = tasks.filter((task) => task.status === "done").length;
  const inProgressTasks = tasks.filter(
    (task) => task.status === "in-progress",
  ).length;
  const pendingTasks = tasks.filter((task) => task.status !== "done").length;

  const chartData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + index);

    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    return {
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
      tasks: tasks.filter(
        (task) => task.dueDateISO?.slice(0, 10) === key,
      ).length,
    };
  });

  return (
    <DashboardShell>
      <div className="space-y-6 lg:space-y-8">
        <div className="flex flex-col gap-1" style={{ animation: "fade-in 0.4s ease-out" }}>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Workspaces</span>
            <span>/</span>
            <span className="font-medium text-foreground">Dashboard</span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <DashboardGreeting />
              <p className="mt-1 text-sm text-muted-foreground">
                You have{" "}
                <span className="font-semibold text-foreground">
                  {loading ? "..." : pendingTasks} tasks
                </span>{" "}
                remaining. Let&apos;s make progress.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 shadow-sm">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-medium text-foreground">
                Your workspace at a glance
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total Projects", value: projects.length, detail: "Across your workspaces" },
            { label: "Total Tasks", value: tasks.length, detail: "Tasks in all projects" },
            { label: "Completed Tasks", value: completedTasks, detail: "Marked as done" },
            { label: "In Progress", value: inProgressTasks, detail: "Currently being worked on" },
          ].map((stat, index) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-card p-5 shadow-sm"
              style={{ animation: `fade-in 0.4s ease-out ${index * 0.08}s both` }}
            >
              <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">
                {loading ? "—" : stat.value}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{stat.detail}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:gap-6 xl:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm xl:col-span-2">
            <div className="mb-4">
              <h2 className="font-semibold text-foreground">Upcoming Task Deadlines</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Tasks due over the next 7 days
              </p>
            </div>
            <ProductivityChart data={chartData} />
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="font-semibold text-foreground">Recent Activity</h2>
            </div>
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                Activity history is not available yet.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Activity tracking will be added with the backend activity API.
              </p>
            </div>
          </div>
        </div>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Recent Projects</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Projects across your workspaces
              </p>
            </div>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:gap-2"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading projects...</p>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">No projects yet.</p>
              <Link href="/projects" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
                Create your first project
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {projects.slice(0, 4).map((project, index) => {
                const projectTasks = tasks.filter((task) => task.projectId === project.id);
                const done = projectTasks.filter((task) => task.status === "done").length;
                const progress = projectTasks.length
                  ? Math.round((done / projectTasks.length) * 100)
                  : 0;

                return (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="group rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
                    style={{ animation: `fade-in 0.4s ease-out ${index * 0.08}s both` }}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <FolderKanban className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-foreground">{project.name}</h3>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {project.description || "No description"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{project.status}</span>
                      <span>{done}/{projectTasks.length} tasks</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {progress}% complete
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-foreground">My Tasks</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Tasks across all your projects
              </p>
            </div>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:gap-2"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No tasks found in your projects.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {tasks.slice(0, 8).map((task) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="block"
                >
                  <TaskItem task={task as Task} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}

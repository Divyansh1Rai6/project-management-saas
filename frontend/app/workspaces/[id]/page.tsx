'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  FolderKanban,
  Users,
  CalendarDays,
  Plus,
  Pencil,
} from 'lucide-react';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageHeader } from '@/components/dashboard/page-header';
import {
  BackendProjectCard,
  type BackendProject,
} from '@/components/dashboard/backend-project-card';
import { AvatarGroup } from '@/components/dashboard/avatar-group';
import { cn } from '@/lib/utils';
import { members, type Workspace } from '@/lib/mock-data';

type WorkspaceResponse = {
  id: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
};

type ApiProjectResponse = {
  id: string;
  name: string;
  description: string;
  status: string;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
};

function mapProjectStatus(status: string): BackendProject['status'] {
  switch ( status.toLowerCase() ) {
    case 'planning':
      return 'planning';
    case 'in-progress':
      return 'in-progress';
    case 'completed':
      return 'completed';
    default:
      return 'planning';
  }
}

export default function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<BackendProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectStatus, setProjectStatus] = useState('Planning');
  const [projectSubmitting, setProjectSubmitting] = useState(false);
  const [projectFormError, setProjectFormError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspaceAndProjects() {
      setLoading(true);
      setError('');

      try {
        const workspaceResponse = await fetch(
          `/api/workspaces/${encodeURIComponent(id)}`,
          {
            method: 'GET',
            cache: 'no-store',
          },
        );

        const workspaceResult = await workspaceResponse.json();

        if (!workspaceResponse.ok) {
          throw new Error(
            workspaceResult.message || 'Unable to load workspace',
          );
        }

        const workspaceData =
          workspaceResult.data as WorkspaceResponse | undefined;

        if (
          !workspaceData ||
          typeof workspaceData.id !== 'string' ||
          typeof workspaceData.name !== 'string'
        ) {
          throw new Error('Invalid workspace response');
        }

        const workspaceItem: Workspace = {
          id: workspaceData.id,
          name: workspaceData.name,
          description: 'No description yet',
          color: 'bg-indigo-500',
          icon: 'Layers',
          projectCount: 0,
          memberCount: 1,
          members: [members.am],
          createdAt: workspaceData.createdAt
            ? new Date(workspaceData.createdAt).toLocaleDateString()
            : 'Recently created',
        };

        const projectsResponse = await fetch(
          `/api/projects?workspaceId=${encodeURIComponent(id)}`,
          {
            method: 'GET',
            cache: 'no-store',
          },
        );

        const projectsResult = await projectsResponse.json();

        if (!projectsResponse.ok) {
          throw new Error(
            projectsResult.message || 'Unable to load projects',
          );
        }

        if (!Array.isArray(projectsResult.data)) {
          throw new Error('Invalid projects response');
        }

        const projectItems: BackendProject[] = (
          projectsResult.data as ApiProjectResponse[]
        ).map((project) => ({
          id: project.id,
          name: project.name,
          description: project.description || '',
          status: mapProjectStatus(project.status),
          workspaceId: project.workspaceId,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        }));

        workspaceItem.projectCount = projectItems.length;

        if (!cancelled) {
          setWorkspace(workspaceItem);
          setProjects(projectItems);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Something went wrong. Please try again.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadWorkspaceAndProjects();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleCreateProject(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setProjectFormError('');

    const name = projectName.trim();
    const description = projectDescription.trim();

    if (!name || name.length > 100) {
      setProjectFormError('Project name must be between 1 and 100 characters.');
      return;
    }

    if (!description || description.length > 2000) {
      setProjectFormError(
        'Description must be between 1 and 2000 characters.',
      );
      return;
    }

    setProjectSubmitting(true);

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          description,
          status: projectStatus,
          workspaceId: id,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || 'Unable to create project.');
      }

      const createdProject = result.data as ApiProjectResponse;

      const newProject: BackendProject = {
        id: createdProject.id,
        name: createdProject.name,
        description: createdProject.description || '',
        status: mapProjectStatus(createdProject.status),
        workspaceId: createdProject.workspaceId,
        createdAt: createdProject.createdAt,
        updatedAt: createdProject.updatedAt,
      };

      setProjects((previous) => [newProject, ...previous]);

      setWorkspace((previous) =>
        previous
          ? { ...previous, projectCount: previous.projectCount + 1 }
          : previous,
      );

      setProjectModalOpen(false);
      setProjectName('');
      setProjectDescription('');
      setProjectStatus('Planning');
    } catch (err) {
      setProjectFormError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setProjectSubmitting(false);
    }
  }

  if (loading) {
    return (
      <DashboardShell>
        <div className="py-16 text-center text-sm text-muted-foreground">
          Loading workspace...
        </div>
      </DashboardShell>
    );
  }

  if (error || !workspace) {
    return (
      <DashboardShell>
        <div className="rounded-xl border border-dashed border-border bg-card py-16 text-center">
          <p className="text-sm font-medium text-foreground">
            {error || 'Workspace not found'}
          </p>
          <button
            onClick={() => router.push('/workspaces')}
            className="mt-3 text-sm font-medium text-primary hover:underline"
          >
            Back to Workspaces
          </button>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <button
          onClick={() => router.push('/workspaces')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Workspaces
        </button>

        <PageHeader
          title={workspace.name}
          breadcrumb={['Home', 'Workspaces', workspace.name]}
        />

        <div
          className="rounded-xl border border-border bg-card p-6 shadow-sm"
          style={{ animation: 'fade-in 0.4s ease-out' }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  'flex h-14 w-14 items-center justify-center rounded-xl text-white shadow-sm',
                  workspace.color,
                )}
              >
                <FolderKanban className="h-7 w-7" />
              </div>

              <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {workspace.name}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {workspace.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled
              title="Workspace editing will be connected later"
              className="inline-flex cursor-not-allowed items-center gap-1.5 self-start rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground opacity-60"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5" />
                Projects
              </div>
              <p className="mt-1 text-xl font-bold text-foreground">
                {projects.length}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                Members
              </div>
              <p className="mt-1 text-xl font-bold text-foreground">
                1
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                Created
              </div>
              <p className="mt-1 text-sm font-bold text-foreground">
                {workspace.createdAt}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="text-xs text-muted-foreground">Team</div>
              <div className="mt-1.5">
                <AvatarGroup members={workspace.members} />
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Projects in this Workspace
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {projects.length} projects
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setProjectFormError('');
                setProjectModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Add Project
            </button>
          </div>

          {projects.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((project, index) => (
                <BackendProjectCard
                  key={project.id}
                  project={project}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-card py-16 text-center">
              <FolderKanban className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-medium text-foreground">
                No projects yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first project in this workspace.
              </p>
            </div>
          )}
        </div>
        {projectModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={(event) => {
              if (event.target === event.currentTarget && !projectSubmitting) {
                setProjectModalOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-project-title"
              className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl"
            >
              <div className="mb-5">
                <h2
                  id="create-project-title"
                  className="text-xl font-semibold text-foreground"
                >
                  Create Project
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a project to {workspace.name}.
                </p>
              </div>

              <form onSubmit={handleCreateProject} className="space-y-4">
                <div>
                  <label
                    htmlFor="project-name"
                    className="mb-1.5 block text-sm font-medium text-foreground"
                  >
                    Project name
                  </label>
                  <input
                    id="project-name"
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    maxLength={100}
                    required
                    autoFocus
                    placeholder="e.g. Website redesign"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="project-description"
                    className="mb-1.5 block text-sm font-medium text-foreground"
                  >
                    Description
                  </label>
                  <textarea
                    id="project-description"
                    value={projectDescription}
                    onChange={(event) =>
                      setProjectDescription(event.target.value)
                    }
                    maxLength={2000}
                    required
                    rows={4}
                    placeholder="What is this project about?"
                    className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="project-status"
                    className="mb-1.5 block text-sm font-medium text-foreground"
                  >
                    Status
                  </label>
                  <select
                    id="project-status"
                    value={projectStatus}
                    onChange={(event) => setProjectStatus(event.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="Planning">Planning</option>
                    <option value="In-progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                {projectFormError && (
                  <p role="alert" className="text-sm text-destructive">
                    {projectFormError}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={projectSubmitting}
                    onClick={() => setProjectModalOpen(false)}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={projectSubmitting}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {projectSubmitting ? 'Creating...' : 'Create Project'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

import { CalendarDays, FolderKanban } from "lucide-react";
import { ProjectStatusBadge } from "./badges";
import { AvatarGroup } from "./avatar-group";
import { members, type ProjectStatus } from "@/lib/mock-data";

export type BackendProject = {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
};

export function BackendProjectCard({
  project,
  index,
}: {
  project: BackendProject;
  index: number;
}) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
      style={{
        animation: `fade-in 0.4s ease-out ${index * 0.08}s both`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <FolderKanban className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-semibold text-foreground">
            {project.name}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
            {project.description || "No description provided"}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <ProjectStatusBadge status={project.status} />
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" />
          Created{" "}
          {project.createdAt
            ? new Date(project.createdAt).toLocaleDateString()
            : "Recently"}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <AvatarGroup members={[members.am]} />
        <span className="text-xs text-muted-foreground">
          Project
        </span>
      </div>
    </div>
  );
}

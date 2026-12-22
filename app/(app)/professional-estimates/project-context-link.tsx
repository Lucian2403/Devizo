import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ProjectNotFoundError } from "@/domain/projects/project.service";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import { getProjectService } from "@/server/container";

/** Keeps the owning project one click away from every professional estimate page. */
export async function ProjectContextLink({ projectId }: { projectId: string | null }) {
  if (!projectId) return null;
  const { org } = await requireCurrentOrg();
  try {
    const project = await getProjectService().getProject(org.id, projectId);
    return (
      <Button asChild variant="ghost" size="sm">
        <Link href={`/projects/${project.id}`}>Proiect: {project.name}</Link>
      </Button>
    );
  } catch (error) {
    if (error instanceof ProjectNotFoundError) return null;
    throw error;
  }
}

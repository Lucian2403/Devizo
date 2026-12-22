import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import { SUPPORTED_CURRENCIES } from "@/domain/shared/types";
import { isWorkspaceUuid } from "@/domain/professional-estimates/workspace-identifiers";
import { ProjectNotFoundError } from "@/domain/projects/project.service";
import { getProfessionalObjectEstimateService, getProjectService } from "@/server/container";
import { createProfessionalEstimate } from "../actions";
import { ProfessionalEstimateCreateForm } from "../professional-estimate-create-form";

export default async function NewProfessionalEstimatePage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string; constructionObjectId?: string }>;
}) {
  const { org } = await requireCurrentOrg();
  const { projectId: requestedProjectId, constructionObjectId } = await searchParams;
  const projectId =
    requestedProjectId && isWorkspaceUuid(requestedProjectId) ? requestedProjectId : undefined;

  let project = null;
  if (projectId) {
    try {
      project = await getProjectService().getProject(org.id, projectId);
    } catch (error) {
      if (error instanceof ProjectNotFoundError) notFound();
      throw error;
    }
  }
  // Inside a project only that project's objects are offered, so an estimate
  // cannot silently attach to an object of another project.
  const objects = (await getProfessionalObjectEstimateService().listConstructionObjects(org.id))
    .filter((object) => !project || object.projectId === project.id);
  const defaultObjectId = objects.some((object) => object.id === constructionObjectId)
    ? constructionObjectId
    : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={project ? `/projects/${project.id}` : "/professional-estimates"}>
            {project ? `← Înapoi la proiectul ${project.name}` : "← Înapoi la devize"}
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold text-heading">
          Deviz profesional nou
        </h1>
      </div>
      <ProfessionalEstimateCreateForm
        action={createProfessionalEstimate}
        currencies={SUPPORTED_CURRENCIES}
        objects={objects}
        projectId={project?.id}
        defaultObjectId={defaultObjectId}
      />
    </div>
  );
}
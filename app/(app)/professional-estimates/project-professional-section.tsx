import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import {
  getProfessionalEstimateWorkspaceService,
  getProfessionalGeneralEstimateService,
  getProfessionalObjectEstimateService,
} from "@/server/container";
import { createConstructionObject } from "../projects/actions";
import { ConstructionObjectForm } from "./construction-object-form";

/** Entry point of the professional workflow: a project's objects and the estimates built on them. */
export async function ProjectProfessionalSection({ projectId }: { projectId: string }) {
  const { org } = await requireCurrentOrg();
  const [objects, localEstimates, objectEstimates, generalEstimates] = await Promise.all([
    getProfessionalObjectEstimateService().listConstructionObjects(org.id),
    getProfessionalEstimateWorkspaceService().listProfessionalEstimates(org.id),
    getProfessionalObjectEstimateService().list(org.id),
    getProfessionalGeneralEstimateService().list(org.id),
  ]);
  const projectObjects = objects.filter((object) => object.projectId === projectId);
  const projectGeneralEstimates = generalEstimates.filter(
    (estimate) => estimate.projectId === projectId,
  );

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Devize profesionale</h2>
        <Button asChild size="sm" variant="outline">
          <Link href={`/professional-estimates/object-estimates/new?projectId=${projectId}`}>
            Deviz pe obiect nou
          </Link>
        </Button>
      </div>
      <ConstructionObjectForm action={createConstructionObject.bind(null, projectId)} />
      {projectObjects.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-sm text-muted-foreground">
          Niciun obiect de construcție în acest proiect.
        </div>
      ) : (
        <ul className="space-y-3">
          {projectObjects.map((object) => (
            <li key={object.id} className="space-y-2 rounded-xl border bg-background/60 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">
                  {object.code ? `${object.code} · ` : ""}{object.name}
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/professional-estimates/new?projectId=${projectId}&constructionObjectId=${object.id}`}
                  >
                    Deviz local nou
                  </Link>
                </Button>
              </div>
              <ul className="space-y-1 text-sm">
                {localEstimates
                  .filter(({ constructionObject }) => constructionObject.id === object.id)
                  .map(({ context }) => (
                    <li key={context.id}>
                      <Link className="hover:text-primary" href={`/professional-estimates/${context.id}`}>
                        Deviz local: {context.name}
                      </Link>
                    </li>
                  ))}
                {objectEstimates
                  .filter((estimate) => estimate.constructionObjectId === object.id)
                  .map((estimate) => (
                    <li key={estimate.id}>
                      <Link
                        className="hover:text-primary"
                        href={`/professional-estimates/object-estimates/${estimate.id}`}
                      >
                        Deviz pe obiect: {estimate.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <h3 className="text-sm font-semibold">Devize generale</h3>
        <Button asChild size="sm" variant="outline">
          <Link href="/professional-estimates/general-estimates/new">Deviz general nou</Link>
        </Button>
      </div>
      {projectGeneralEstimates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Niciun deviz general cu devize pe obiect din acest proiect.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {projectGeneralEstimates.map((estimate) => (
            <li key={estimate.id}>
              <Link
                className="hover:text-primary"
                href={`/professional-estimates/general-estimates/${estimate.id}`}
              >
                Deviz general: {estimate.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
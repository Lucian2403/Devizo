import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import { getProfessionalForm9Draft } from "@/server/professionalForm9Draft";
import { ProfessionalGeneralEstimateNotFoundError } from "@/domain/professional-estimates/professional-general-estimate.service";
import type { AuditStatus } from "@/domain/professional-estimates/general-readiness-audit";

const statusLabels: Record<AuditStatus, string> = {
  checked: "Calcul / condiție verificată automat",
  review: "De verificat de specialist",
  blocked: "Calcul sau condiție incompletă",
};

export default async function GeneralReadinessAuditPage({
  params,
}: {
  params: Promise<{ generalEstimateId: string }>;
}) {
  const { generalEstimateId } = await params;
  const { org } = await requireCurrentOrg();
  let model;
  try {
    model = await getProfessionalForm9Draft(org.id, generalEstimateId);
  } catch (error) {
    if (error instanceof ProfessionalGeneralEstimateNotFoundError) notFound();
    throw error;
  }
  const { estimate, audit } = model;
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <Link className="text-sm underline" href={
        "/professional-estimates/general-estimates/" + estimate.id
      }>
        Înapoi la Devizul General
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Verificarea completitudinii devizului</h1>
        <p className="text-sm text-muted-foreground">
          {estimate.name} · {estimate.valuationDate} · {estimate.currency}
        </p>
        <p className="text-sm">
          Acest control separă validările automate de deciziile profesionale.
          O sumă zero sau un calcul automat corect nu dovedesc că o categorie de
          cheltuieli este completă ori legal neaplicabilă.
        </p>
      </div>
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Rezumat verificări">
        <div className="rounded-lg border p-4">
          <p className="text-2xl font-semibold tabular-nums">{audit.checked}</p>
          <p className="text-sm text-muted-foreground">Verificate automat</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-2xl font-semibold tabular-nums">{audit.review}</p>
          <p className="text-sm text-muted-foreground">Necesită analiză profesională</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-2xl font-semibold tabular-nums">{audit.blocked}</p>
          <p className="text-sm text-muted-foreground">Incomplete sau blocate</p>
        </div>
      </section>
      <div className="rounded-lg border p-4">
        <h2 className="font-semibold">Starea aprobării: indisponibilă</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Lista este orientativă, generată din datele curente și nu reprezintă
          aprobare, audit fiscal sau confirmarea completitudinii legale.
          Rezolvarea verificărilor nu deblochează automat aprobarea.
        </p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Rezultatele verificărilor</h2>
        {audit.checks.map((check) => (
          <article key={check.id} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-semibold">{check.title}</h3>
              <span className="text-xs font-medium text-muted-foreground">
                {statusLabels[check.status]}
              </span>
            </div>
            <p className="mt-2 text-sm">{check.detail}</p>
            <Link className="mt-2 inline-block text-sm underline" href={check.href}>
              Vezi devizul sau calculul
            </Link>
          </article>
        ))}
      </section>
      <p className="text-xs text-muted-foreground">
        Referință structurală: CP L.01.01-2012, Formularul nr. 9. Pentru
        verificările fără un formular dedicat, specialistul trebuie încă să
        consulte documentația investiției. Nu există salvare a unei decizii
        profesionale în această etapă.
      </p>
    </main>
  );
}

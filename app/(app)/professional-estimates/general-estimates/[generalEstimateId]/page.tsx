import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/ui/date-display";
import { formatProfessionalResourceMoney } from "@/lib/ui/professional-resource-money";
import {
  PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS,
  type ProfessionalGeneralEstimateChapterTotals,
} from "@/domain/professional-estimates/calculation";
import {
  ProfessionalGeneralEstimateNotFoundError,
} from "@/domain/professional-estimates/professional-general-estimate.service";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import {
  getProfessionalGeneralEstimateService,
  getProfessionalTemporaryWorksService,
  getProfessionalWinterConditionsService,
  getProfessionalGeneralReserveService,
  getProfessionalSdncService,
  getProfessionalVatService,
} from "@/server/container";
import {
  addProfessionalGeneralEstimateEntry,
  updateProfessionalGeneralEstimateEntry,
} from "../../actions";
import {
  AddObjectEstimateForm,
  GeneralEstimateEntryControls,
} from "../general-estimate-forms";
import {
  installTemporaryWorksRulePack,
  saveTemporaryWorksDecision,
} from "../temporary-works-actions";
import {
  TemporaryWorksDecisionForm,
  TemporaryWorksPackForm,
} from "../temporary-works-forms";
import { installWinterRulePack, saveWinterDecision } from "../winter-conditions-actions";
import { WinterDecisionForm, WinterRulePackForm } from "../winter-conditions-forms";
import { saveGeneralReserveDecision } from "../general-reserve-actions";
import { GeneralReserveForm } from "../general-reserve-form";
import { saveSdncDecision } from "../sdnc-actions";
import { SdncForm } from "../sdnc-form";
import { SDNC_2026_LEGAL } from "@/domain/professional-estimates/professional-sdnc.service";
import { VAT_2026_LEGAL } from "@/domain/professional-estimates/professional-vat.service";
import { saveVatDecision } from "../vat-actions";
import { VatForm } from "../vat-form";

const columns = [
  ["constructionWorks", "Lucrări de construcții"],
  ["installationWorks", "Lucrări de montaj"],
  ["equipmentFurnitureInventory", "Utilaj, mobilier și inventar"],
  ["otherCosts", "Alte cheltuieli"],
  ["total", "Total"],
] as const;

export default async function ProfessionalGeneralEstimateDetailPage({
  params,
}: {
  params: Promise<{ generalEstimateId: string }>;
}) {
  const { generalEstimateId } = await params;
  const { org } = await requireCurrentOrg();
  let estimate;
  try {
    estimate = await getProfessionalGeneralEstimateService().get(
      org.id,
      generalEstimateId,
    );
  } catch (error) {
    if (error instanceof ProfessionalGeneralEstimateNotFoundError) notFound();
    throw error;
  }
  const temporaryWorks = await getProfessionalTemporaryWorksService().getView(
    org.id,
    {
      id: estimate.id,
      valuationDate: estimate.valuationDate,
      currency: estimate.currency,
      complete: estimate.complete,
      totals: estimate.totals,
    },
  );
  const winterConditions = await getProfessionalWinterConditionsService().getView(
    org.id,
    {
      id: estimate.id,
      valuationDate: estimate.valuationDate,
      currency: estimate.currency,
      complete: estimate.complete,
      totals: estimate.totals,
    },
    temporaryWorks,
  );
  const generalReserve = await getProfessionalGeneralReserveService().getView(
    org.id, estimate.id, estimate.valuationDate,
    winterConditions.complete ? winterConditions.adjustedTotals : null,
  );
  const sdnc = await getProfessionalSdncService().getView(
    org.id, estimate.id, estimate.valuationDate, generalReserve.ready,
  );
  const vat = await getProfessionalVatService().getView(org.id, estimate.id, {
    valuationDate: estimate.valuationDate,
    currency: estimate.currency,
    withReserve: generalReserve.ready && generalReserve.result
      ? generalReserve.result.withReserve : null,
  });
  const selectedWinterRule = winterConditions.decision?.ruleDefinitionId
    ? winterConditions.installedRules.find(
        (rule) => rule.id === winterConditions.decision?.ruleDefinitionId,
      ) ?? null
    : null;
  const selectedTemporaryRule =
    temporaryWorks.decision?.ruleDefinitionId
      ? temporaryWorks.installedRules.find(
          (rule) => rule.id === temporaryWorks.decision?.ruleDefinitionId,
        ) ?? null
      : null;
  const addEntryAction = addProfessionalGeneralEstimateEntry.bind(
    null,
    generalEstimateId,
  );
  const installTemporaryPackAction = installTemporaryWorksRulePack.bind(
    null,
    generalEstimateId,
  );
  const saveTemporaryWorksAction = saveTemporaryWorksDecision.bind(
    null,
    generalEstimateId,
  );
  const installWinterPackAction = installWinterRulePack.bind(null, generalEstimateId);
  const saveWinterAction = saveWinterDecision.bind(null, generalEstimateId);
  const saveReserveAction = saveGeneralReserveDecision.bind(null, generalEstimateId);
  const saveSdncAction = saveSdncDecision.bind(null, generalEstimateId);
  const saveVatAction = saveVatDecision.bind(null, generalEstimateId);

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/professional-estimates/general-estimates">← Înapoi la devizele generale</Link>
        </Button>
        <h1 className="text-2xl font-semibold text-heading">
          Deviz general: {estimate.name}
        </h1>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-4">
            <Detail label="Cod">{estimate.code || "—"}</Detail>
            <Detail label="Data evaluării">{formatDate(estimate.valuationDate)}</Detail>
            <Detail label="Monedă">{estimate.currency}</Detail>
            {estimate.notes && <Detail label="Note">{estimate.notes}</Detail>}
          </dl>
          <p className="mt-4 border-t pt-3 text-sm text-amber-800">
            Devizul general folosește valorile curente ale devizelor pe obiect.
            Valorile nu sunt încă înghețate într-o versiune finală.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            TVA este tratat într-un modul preliminar separat; nu există încă
            o versiune finală aprobată a Devizului General.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Devize pe obiect asociate</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Nr.</th>
                  <th className="px-3 py-2 font-medium">Deviz pe obiect / proveniență</th>
                  <th className="px-3 py-2 font-medium">Capitol</th>
                  {columns.map(([, label]) => (
                    <th key={label} className="px-3 py-2 text-right font-medium">{label}</th>
                  ))}
                  <th className="px-3 py-2 font-medium">Stare</th>
                  <th className="px-3 py-2 font-medium">Acțiuni</th>
                </tr>
              </thead>
              <tbody>
                {estimate.entries.map((entry) => {
                  const source = entry.objectEstimate;
                  const totals =
                    source?.complete && !entry.eligibilityError
                      ? source.totals
                      : null;
                  return (
                    <tr key={entry.id} className="border-b border-border/70 align-top last:border-0">
                      <td className="px-3 py-3">
                        {entry.chapterNumber}-{entry.chapterPositionNumber}
                      </td>
                      <td className="px-3 py-3">
                        {source ? (
                          <>
                            <Link
                              className="font-medium text-primary underline-offset-4 hover:underline"
                              href={`/professional-estimates/object-estimates/${source.id}`}
                            >
                              {source.name}
                            </Link>
                            <p className="mt-1 break-all text-xs text-muted-foreground">
                              Intrare generală: {entry.id}<br />
                              Deviz pe obiect: {source.id}<br />
                              Obiect de construcție: {source.constructionObjectName} ({source.constructionObjectId})<br />
                              Data evaluării: {formatDate(source.valuationDate)} · {source.currency}
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Deviz pe obiect indisponibil</span>
                        )}
                        {entry.eligibilityError && (
                          <p className="mt-1 text-xs text-destructive">{entry.eligibilityError}</p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        Capitolul {entry.chapterNumber}
                      </td>
                      {columns.map(([key]) => (
                        <td key={key} className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                          {totals
                            ? formatProfessionalResourceMoney(totals[key], estimate.currency)
                            : "—"}
                        </td>
                      ))}
                      <td className="px-3 py-3">
                        {source?.complete && !entry.eligibilityError ? "Complet" : "Incomplet"}
                        {!entry.included && (
                          <span className="block text-xs text-muted-foreground">Exclus</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <GeneralEstimateEntryControls
                          action={updateProfessionalGeneralEstimateEntry.bind(
                            null,
                            generalEstimateId,
                            entry.id,
                          )}
                          entry={entry}
                        />
                      </td>
                    </tr>
                  );
                })}
                {estimate.entries.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-3 py-6 text-center text-muted-foreground">
                      Nu există devize pe obiect asociate.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Pozițiile sunt numerotate pe capitol și păstrează proveniența live.
            Asocierea și capitolul sunt alegeri explicite.
          </p>
          <div className="border-t pt-4">
            <h2 className="mb-3 text-sm font-semibold text-heading">Asociază un deviz pe obiect</h2>
            <AddObjectEstimateForm action={addEntryAction} candidates={estimate.candidates} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Subtotal surse înainte de cheltuieli normative</CardTitle></CardHeader>
        <CardContent>
          {estimate.complete && estimate.totals ? (
            <div className="space-y-5">
              {PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS.map(({ number, label }) => (
                <section key={number} className="space-y-2 border-b pb-4 last:border-0">
                  <h2 className="font-semibold text-heading">
                    Capitolul {number} — {label}
                  </h2>
                  <TotalsRow
                    totals={estimate.totals!.chapters[number]}
                    currency={estimate.currency}
                  />
                </section>
              ))}
              <section className="space-y-2 border-t pt-4">
                <h2 className="font-semibold text-heading">Subtotal surse — capitolele 1–12</h2>
                <TotalsRow totals={estimate.totals.totals} currency={estimate.currency} emphasized />
              </section>
            </div>
          ) : (
            <p className="text-sm font-medium text-amber-800">
              Devizul general este incomplet. Includeți cel puțin un deviz pe obiect
              complet, cu aceeași dată și monedă. Nu este afișat niciun subtotal
              monetar până la completare.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cheltuieli normative ale devizului general</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <section className="space-y-4">
            <div>
              <h2 className="font-semibold text-heading">
                Clădiri și construcții speciale provizorii
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                NCM L.02.05-2012 · Capitolul 8 — Organizarea construcțiilor.
                Baza procentuală folosește numai lucrările de construcții și
                montaj din capitolele 1–7.
              </p>
            </div>

            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium text-heading">
                Pachetul oficial NCM L.02.05-2012
              </summary>
              <div className="pt-4">
                <TemporaryWorksPackForm
                  action={installTemporaryPackAction}
                  view={temporaryWorks}
                />
              </div>
            </details>

            {temporaryWorks.base && (
              <dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3">
                <Detail label="Bază construcții, cap. 1–7">
                  {formatProfessionalResourceMoney(
                    temporaryWorks.base.construction,
                    estimate.currency,
                  )}
                </Detail>
                <Detail label="Bază montaj, cap. 1–7">
                  {formatProfessionalResourceMoney(
                    temporaryWorks.base.installation,
                    estimate.currency,
                  )}
                </Detail>
                <Detail label="Bază combinată">
                  {formatProfessionalResourceMoney(
                    temporaryWorks.base.combined,
                    estimate.currency,
                  )}
                </Detail>
              </dl>
            )}

            <TemporaryWorksDecisionForm
              key={[
                temporaryWorks.decision?.id ?? "new",
                temporaryWorks.decision?.mode ?? "normative_rate",
                temporaryWorks.decision?.ruleDefinitionId ?? "",
                temporaryWorks.decision?.projectCondition ?? "",
                temporaryWorks.decision?.updatedAt?.toISOString() ?? "",
              ].join(":")}
              action={saveTemporaryWorksAction}
              view={temporaryWorks}
            />

            {temporaryWorks.error && (
              <p className="text-sm font-medium text-amber-800">
                {temporaryWorks.error}
              </p>
            )}

            {temporaryWorks.result && (
              <div className="space-y-4 rounded-lg border p-4">
                <div className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Metodă">
                    {temporaryWorks.result.mode === "normative_rate"
                      ? "Normă procentuală NCM"
                      : temporaryWorks.result.mode === "project_calculation"
                        ? "Calcul conform proiectului"
                        : "Bază obiectiv zero"}
                  </Detail>
                  {selectedTemporaryRule && (
                    <>
                      <Detail label="Poziția NCM">
                        {selectedTemporaryRule.ruleCode} — {selectedTemporaryRule.name}
                      </Detail>
                      <Detail label="Normă">
                        {selectedTemporaryRule.value}%
                      </Detail>
                      <Detail label="Referință">
                        {selectedTemporaryRule.sourceReference}
                      </Detail>
                    </>
                  )}
                  {temporaryWorks.result.coefficient && (
                    <Detail label="Coeficient">
                      {temporaryWorks.result.coefficient}
                    </Detail>
                  )}
                  {temporaryWorks.decision?.mode === "project_calculation" &&
                    temporaryWorks.decision.projectReference && (
                      <Detail label="Referință proiect">
                        {temporaryWorks.decision.projectReference}
                      </Detail>
                    )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Construcții provizorii — construcții">
                    {formatProfessionalResourceMoney(
                      temporaryWorks.result.temporaryConstruction,
                      estimate.currency,
                    )}
                  </Detail>
                  <Detail label="Construcții provizorii — montaj">
                    {formatProfessionalResourceMoney(
                      temporaryWorks.result.temporaryInstallation,
                      estimate.currency,
                    )}
                  </Detail>
                  <Detail label="Total construcții provizorii">
                    {formatProfessionalResourceMoney(
                      temporaryWorks.result.temporaryTotal,
                      estimate.currency,
                    )}
                  </Detail>
                  <Detail label="Sume recuperate (15%)">
                    {formatProfessionalResourceMoney(
                      temporaryWorks.result.recoverableAmount,
                      estimate.currency,
                    )}
                  </Detail>
                </div>
                <p className="text-xs text-muted-foreground">
                  Suma recuperabilă este prezentată separat conform NCM
                  L.02.05-2012 pct. 4.5 și nu se scade din subtotalul
                  capitolelor 1–12 în această etapă.
                </p>
              </div>
            )}

            <div className="space-y-1 text-xs text-muted-foreground">
              <p>
                Lucrările provizorii neprevăzute în lista de titluri sunt
                tratate prin cheltuielile de regie conform NCM L.02.05-2012
                pct. 3.3 și nu se adaugă automat aici.
              </p>
              <p>
                Cheltuielile individuale prevăzute de proiect la pct. 3.4 nu
                sunt calculate automat în acest milestone.
              </p>
              <p>
                Construcțiile provizorii netipice complexe care au devize pe
                obiect separate nu sunt adăugate încă o dată prin această
                secțiune.
              </p>
            </div>
          </section>

          <section className="space-y-4 border-t pt-6">
            <div>
              <h2 className="font-semibold text-heading">Cheltuieli pentru lucrări pe timp friguros</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                NCM L.02.06-2012 · Capitolul 9. Baza cuprinde numai lucrările
                de construcții și montaj din capitolele 1–8, inclusiv
                construcțiile provizorii deja calculate în capitolul 8.
              </p>
            </div>
            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium text-heading">
                Pachetul oficial NCM L.02.06-2012
              </summary>
              <div className="pt-4">
                <WinterRulePackForm action={installWinterPackAction} view={winterConditions} />
              </div>
            </details>
            {winterConditions.base && (
              <dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3">
                <Detail label="Bază construcții, cap. 1–8">
                  {formatProfessionalResourceMoney(winterConditions.base.construction, estimate.currency)}
                </Detail>
                <Detail label="Bază montaj, cap. 1–8">
                  {formatProfessionalResourceMoney(winterConditions.base.installation, estimate.currency)}
                </Detail>
                <Detail label="Bază combinată">
                  {formatProfessionalResourceMoney(winterConditions.base.combined, estimate.currency)}
                </Detail>
              </dl>
            )}
            <WinterDecisionForm
              key={[
                winterConditions.decision?.id ?? "new",
                winterConditions.decision?.updatedAt?.toISOString() ?? "",
              ].join(":")}
              action={saveWinterAction}
              view={winterConditions}
            />
            {winterConditions.error && (
              <p className="text-sm font-medium text-amber-800">{winterConditions.error}</p>
            )}
            {winterConditions.decision?.mode === "not_applicable" && winterConditions.complete && (
              <p className="text-sm text-muted-foreground">
                Nu s-au adăugat cheltuieli de iarnă: reparații curente într-o clădire încălzită.
              </p>
            )}
            {winterConditions.result && (
              <div className="space-y-3 rounded-lg border p-4">
                <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  {selectedWinterRule && (
                    <>
                      <Detail label="Poziție NCM">
                        {selectedWinterRule.ruleCode} — {selectedWinterRule.name}
                      </Detail>
                      <Detail label="Normă">{selectedWinterRule.value}%</Detail>
                      <Detail label="Referință normativă">{selectedWinterRule.sourceReference}</Detail>
                    </>
                  )}
                  <Detail label="Coeficient K">{winterConditions.result.coefficient}</Detail>
                  <Detail label="Calcul timp friguros — construcții">
                    {formatProfessionalResourceMoney(winterConditions.result.winterConstruction, estimate.currency)}
                  </Detail>
                  <Detail label="Calcul timp friguros — montaj">
                    {formatProfessionalResourceMoney(winterConditions.result.winterInstallation, estimate.currency)}
                  </Detail>
                  <Detail label="Total timp friguros, capitolul 9">
                    {formatProfessionalResourceMoney(winterConditions.result.winterTotal, estimate.currency)}
                  </Detail>
                </dl>
                <p className="text-xs text-muted-foreground">
                  Valoarea este inclusă în capitolul 9 al subtotalului ajustat de mai jos;
                  nu este un calcul al decontărilor contractuale pe zile efective.
                </p>
              </div>
            )}
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Subtotal capitolele 1–12 după ajustările normative</CardTitle>
        </CardHeader>
        <CardContent>
          {winterConditions.complete && winterConditions.adjustedTotals ? (
            <div className="space-y-5">
              {PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS.map(({ number, label }) => (
                <section
                  key={number}
                  className="space-y-2 border-b pb-4 last:border-0"
                >
                  <h2 className="font-semibold text-heading">
                    Capitolul {number} — {label}
                  </h2>
                  <TotalsRow
                    totals={winterConditions.adjustedTotals!.chapters[number]}
                    currency={estimate.currency}
                  />
                </section>
              ))}
              <section className="space-y-2 border-t pt-4">
                <h2 className="font-semibold text-heading">
                  Subtotal capitolele 1–12 după capitolele 8 și 9
                </h2>
                <TotalsRow
                  totals={winterConditions.adjustedTotals.totals}
                  currency={estimate.currency}
                  emphasized
                />
              </section>
              <p className="text-sm font-medium text-amber-800">
                Acesta nu este totalul final al investiției. Rezerva este
                calculată separat mai jos; alte cheltuieli normative, SDNC și
                TVA nu sunt încă incluse.
              </p>
            </div>
          ) : (
            <p className="text-sm font-medium text-amber-800">
              Subtotalul ajustat nu este disponibil până când sursele de bază,
              calculul construcțiilor provizorii și decizia pentru timp friguros
              sunt complete.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rezerva pentru cheltuieli neprevăzute — după capitolele 1–12</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            CP L.01.01-2012, pct. 6.11: 2% pentru obiective sociale,
            3% pentru obiective de producere sau 6% pentru studii și
            calcule tehnico-economice. Categoria se stabilește explicit.
            Rezerva nu modifică sumele din capitolul 9.
          </p>
          <GeneralReserveForm
            key={[generalReserve.savedDecision?.id ?? "new",
              generalReserve.savedDecision?.updatedAt.toISOString() ?? ""].join(":")}
            action={saveReserveAction}
            view={generalReserve}
          />
          {generalReserve.error && (
            <p className="text-sm text-amber-800">{generalReserve.error}</p>
          )}
          {generalReserve.result && (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Detail label="Subtotal capitolele 1–12">
                  {formatProfessionalResourceMoney(generalReserve.result.base.total, estimate.currency)}
                </Detail>
                <Detail label={`Rezervă (${generalReserve.result.ratePercent}%)`}>
                  {formatProfessionalResourceMoney(generalReserve.result.reserve.total, estimate.currency)}
                </Detail>
                <Detail label="Total cu rezervă">
                  {formatProfessionalResourceMoney(generalReserve.result.withReserve.total, estimate.currency)}
                </Detail>
              </div>
              <h3 className="text-sm font-semibold text-heading">
                Rezerva repartizată pe coloane
              </h3>
              <TotalsRow totals={generalReserve.result.reserve} currency={estimate.currency} />
              <p className="text-xs text-muted-foreground">
                {generalReserve.result.sourceReference}. Suma de mai sus nu este
                încă TOTAL DEVIZ GENERAL; SDNC și TVA se tratează separat.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SDNC — contribuția pentru normative în construcții (2026)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            În anul fiscal 2026, cota este de 0,5% din investițiile anuale
            eligibile în capital fix. Aplicabilitatea depinde de tipul
            lucrării, autorizație, finanțare și excepțiile legale.
            Baza anuală nu se preia automat din deviz.
          </p>
          <p className="text-xs text-muted-foreground">
            {SDNC_2026_LEGAL.legalBasis}.{" "}
            <a href={SDNC_2026_LEGAL.rateSource}
              target="_blank" rel="noopener noreferrer" className="underline">
              Cota oficială (SFS)
            </a>{" · "}
            <a href={SDNC_2026_LEGAL.baseSource}
              target="_blank" rel="noopener noreferrer" className="underline">
              Baza anuală (SFS)
            </a>{" · "}
            <a href={SDNC_2026_LEGAL.eligibilitySource}
              target="_blank" rel="noopener noreferrer" className="underline">
              Cine datorează contribuția (SFS)
            </a>
          </p>
          <SdncForm
            key={[sdnc.savedDecision?.id ?? "new",
              sdnc.savedDecision?.updatedAt.toISOString() ?? ""].join(":")}
            action={saveSdncAction}
            view={sdnc}
            valuationDate={estimate.valuationDate}
            reserveReady={generalReserve.ready}
          />
          {sdnc.error && <p className="text-sm text-amber-800">{sdnc.error}</p>}
          {sdnc.ready && sdnc.excluded && (
            <div className="rounded-lg border p-4 text-sm">
              SDNC neaplicabil — motiv și documente înregistrate explicit.
              Contribuția anuală nu a fost calculată.
            </div>
          )}
          {sdnc.ready && sdnc.result && (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Detail label="Baza anuală eligibilă — 2026 (MDL)">
                  {formatProfessionalResourceMoney(
                    sdnc.result.annualEligibleInvestmentMdl, "MDL",
                  )}
                </Detail>
                <Detail label="Cota legală">0,5%</Detail>
                <Detail label="SDNC anual calculat (MDL)">
                  {formatProfessionalResourceMoney(
                    sdnc.result.annualContributionMdl, "MDL",
                  )}
                </Detail>
              </div>
              <p className="text-xs text-muted-foreground">
                Suma este distinctă de subtotalul cu rezervă: nu este
                însumată automat în Devizul General și nu reprezintă
                declarația fiscală DNTC26.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>TVA — verificare preliminară pentru Devizul General (2026)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Codul fiscal, art. 96 și 103–104; CP L.01.01-2012, pct. 6.13–6.15.
            Cota-standard de 20% nu se aplică automat totalului investiției.
            Sunt necesare decizii și dovezi pentru fiecare bază impozabilă.
          </p>
          <p className="text-xs text-muted-foreground">
            {VAT_2026_LEGAL.code}.{" "}
            <a href={VAT_2026_LEGAL.taxCodeUrl} target="_blank"
              rel="noopener noreferrer" className="underline">Codul fiscal</a>{" · "}
            <a href={VAT_2026_LEGAL.normsUrl} target="_blank"
              rel="noopener noreferrer" className="underline">E-DNC</a>{" · "}
            <a href={VAT_2026_LEGAL.fiscalPracticeUrl} target="_blank"
              rel="noopener noreferrer" className="underline">SFS</a>
          </p>
          <VatForm
            key={[vat.savedDecision?.id ?? "new",
              vat.savedDecision?.updatedAt.toISOString() ?? ""].join(":")}
            action={saveVatAction}
            view={vat}
            valuationDate={estimate.valuationDate}
            currency={estimate.currency}
            available={generalReserve.ready}
          />
          {vat.error && <p className="text-sm text-amber-800">{vat.error}</p>}
          {vat.ready && vat.calculation && (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Detail label="Baza TVA justificată (MDL)">
                  {formatProfessionalResourceMoney(
                    vat.calculation.totalTaxableBaseMdl, "MDL",
                  )}
                </Detail>
                <Detail label="Cota-standard">20%</Detail>
                <Detail label="TVA estimată (MDL)">
                  {formatProfessionalResourceMoney(vat.calculation.estimatedVatMdl, "MDL")}
                </Detail>
              </div>
              <p className="text-xs text-muted-foreground">
                Calculul este preliminar și nu modifică capitolele 1–12,
                rezerva, SDNC sau totalul investiției. Baza TVA trebuie
                reconfirmată la orice modificare a devizului.
              </p>
            </div>
          )}
          {vat.ready && !vat.calculation && (
            <p className="rounded-lg border p-4 text-sm">
              Tratament fiscal documentat, fără calcul de TVA colectată în
              acest modul. Aceasta nu certifică lipsa TVA nedeductibile din costuri.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Formularul nr. 9 — centralizator de lucru</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Previzualizare tabelară cu capitolele 1–12, rezerva, TVA și SDNC.
            Include verificări și sume reconciliate, dar nu reprezintă
            un Deviz General aprobat sau un total fiscal final.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href={`/professional-estimates/general-estimates/${generalEstimateId}/form9`}>
                Deschide Formularul nr. 9 (proiect de lucru)
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/professional-estimates/general-estimates/${generalEstimateId}/audit`}>
                Verifică completitudinea devizului
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{children}</dd>
    </div>
  );
}

function TotalsRow({
  totals,
  currency,
  emphasized = false,
}: {
  totals: ProfessionalGeneralEstimateChapterTotals;
  currency: string;
  emphasized?: boolean;
}) {
  const values: Array<[string, string]> = [
    ["Lucrări de construcții", totals.constructionWorks],
    ["Lucrări de montaj", totals.installationWorks],
    ["Utilaj, mobilier și inventar", totals.equipmentFurnitureInventory],
    ["Alte cheltuieli", totals.otherCosts],
    ["Total", totals.total],
  ];
  return (
    <dl className={`grid gap-2 sm:grid-cols-2 lg:grid-cols-5 ${emphasized ? "font-semibold" : ""}`}>
      {values.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 whitespace-nowrap text-sm tabular-nums">
            {formatProfessionalResourceMoney(value, currency)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import { getProfessionalForm9Draft } from "@/server/professionalForm9Draft";
import { ProfessionalGeneralEstimateNotFoundError } from "@/domain/professional-estimates/professional-general-estimate.service";
import {
  FORM9_COLUMNS, FORM9_SOURCE, form9Thousands, type Form9Amounts,
} from "@/domain/professional-estimates/calculation/form9-draft";
import { PrintForm9Button } from "./print-button";

const columnLabels = [
  "Lucrări de construcție", "Lucrări de montaj",
  "Utilaj, mobilă, inventar", "Alte cheltuieli", "Total",
] as const;

function Amounts({ amounts }: { amounts: Form9Amounts | null }) {
  const keys = [...FORM9_COLUMNS, "total"] as const;
  return (
    <>
      {keys.map((key) => (
        <td key={key} className="border px-1 py-2 text-right tabular-nums">
          {amounts ? form9Thousands(amounts[key]) : "—"}
        </td>
      ))}
    </>
  );
}

function SummaryRow({
  title, reference, amounts, number,
}: {
  title: string;
  reference: string;
  amounts: Form9Amounts | null;
  number?: string;
}) {
  return (
    <tr>
      <td className="border px-1 py-2 text-center">{number ?? ""}</td>
      <td className="border px-1 py-2">{reference}</td>
      <td className="border px-1 py-2 font-medium">{title}</td>
      <Amounts amounts={amounts} />
      <td className="border px-1 py-2" />
    </tr>
  );
}

export default async function Form9DraftPage({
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
  const { estimate, draft } = model;

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 text-sm sm:px-6">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 12mm; }
          nav, aside, header, footer, .no-print { display: none !important; }
          main { max-width: none !important; margin: 0 !important; padding: 0 !important; }
          body { background: white !important; color: black !important; }
          table { break-inside: auto; font-size: 8pt !important; }
          tr { break-inside: avoid; }
          .print-warning { break-inside: avoid; }
        }
      `}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link className="underline" href={`/professional-estimates/general-estimates/${estimate.id}`}>
          Înapoi la Devizul General
        </Link>
        <Link className="underline" href={`/professional-estimates/general-estimates/${estimate.id}/audit`}>
          Verifică completitudinea
        </Link>
        <PrintForm9Button />
      </div>
      <div className="border-2 border-amber-700 p-3 print-warning">
        <h1 className="text-lg font-bold">
          FORMULAR NR. 9 — PROIECT DE LUCRU, NEAPROBAT
        </h1>
        <p>
          Nu este document semnat sau valoare finală aprobată. Sumele provin
          din devizele curente și se pot modifica.
        </p>
        <p>
          {FORM9_SOURCE.code}, {FORM9_SOURCE.reference} — model de structură.
          Regimul fiscal 2026 este analizat separat.
        </p>
      </div>
      <div className="space-y-1">
        <p><strong>Obiectiv:</strong> {estimate.name}</p>
        <p><strong>Cod:</strong> {estimate.code || "necompletat"}</p>
        <p><strong>Data evaluării:</strong> {estimate.valuationDate}</p>
        <p><strong>Unitate de afișare:</strong> mii lei (MDL), două zecimale.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] border-collapse text-xs">
          <thead>
            <tr>
              <th className="border p-1" rowSpan={2}>Nr.</th>
              <th className="border p-1" rowSpan={2}>Temei</th>
              <th className="border p-1" rowSpan={2}>Denumirea cheltuielilor</th>
              <th className="border p-1" colSpan={5}>Valoarea de deviz, mii lei</th>
              <th className="border p-1" rowSpan={2}>Notă</th>
            </tr>
            <tr>
              {columnLabels.map((label) => (
                <th className="border p-1 text-right" key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {draft.chapters.map((chapter) => (
              <SummaryRow key={chapter.id} number={String(chapter.chapterNumber)}
                title={chapter.description} reference={chapter.reference}
                amounts={chapter.amounts} />
            ))}
            {draft.chapters.length === 0 && (
              <tr><td className="border p-3" colSpan={9}>
                Capitolele nu sunt disponibile: date incomplete sau neconcordante.
              </td></tr>
            )}
            <SummaryRow title="Total capitolele 1–12" reference="Devize pe obiect"
              amounts={draft.chaptersTotal} />
            <SummaryRow title="Rezerva pentru cheltuieli neprevăzute"
              reference="CP L.01.01-2012 pct. 6.11" amounts={draft.reserveAmount} />
            <SummaryRow title="Subtotal cu rezervă" reference="Calcul verificabil"
              amounts={draft.withReserve} />
            <tr>
              <td className="border p-2" colSpan={3}>
                SDNC 2026 — contribuție anuală, evidențiată distinct
              </td>
              <td className="border p-2 text-right" colSpan={5}>
                {draft.sdncNotApplicable
                  ? "Nu se aplică: " + (draft.sdncExclusionReason || "motiv documentat")
                  : draft.sdncAnnual ? form9Thousands(draft.sdncAnnual) + " mii lei"
                    : "—"}
              </td>
              <td className="border p-2">Neinclus automat în subtotal</td>
            </tr>
            <tr>
              <td className="border p-2" colSpan={3}>
                TVA standard, calcul preliminar pe baza documentată
              </td>
              <td className="border p-2 text-right" colSpan={5}>
                {draft.vatAmount ? form9Thousands(draft.vatAmount) + " mii lei" : "—"}
              </td>
              <td className="border p-2">Fără distribuire automată pe coloane</td>
            </tr>
            <tr>
              <td className="border p-2 font-bold" colSpan={3}>
                Total orientativ cu TVA, exclusiv SDNC
              </td>
              <td className="border p-2 text-right font-bold" colSpan={5}>
                {draft.indicativeWithVatExcludingSdnc
                  ? form9Thousands(draft.indicativeWithVatExcludingSdnc) + " mii lei"
                  : "—"}
              </td>
              <td className="border p-2">Nu este totalul final aprobat</td>
            </tr>
            <tr>
              <td className="border p-2 font-bold" colSpan={3}>TOTAL DEVIZ GENERAL</td>
              <td className="border p-2 font-bold text-center" colSpan={5}>
                NEVALIDAT — NU SE POATE APROBA
              </td>
              <td className="border p-2">Etapă de verificare</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs">
        Inclusiv rambursarea materialelor aferente lucrărilor provizorii:
        {" "}{draft.recoverableTemporaryMdl === null ? "nedeterminată"
          : form9Thousands(draft.recoverableTemporaryMdl) + " mii lei"}.
        Este prezentată informativ, fără deducere automată.
      </p>
      <section className="space-y-2 border p-3 print-warning">
        <h2 className="font-semibold">Verificări rămase înainte de aprobare</h2>
        <ul className="list-disc space-y-1 pl-5">
          {draft.blockers.map((reason, i) => <li key={i}>{reason}</li>)}
        </ul>
        <p>
          Valorile afișate sunt rotunjite individual doar la prezentarea
          în mii lei. Calculul intern rămâne la precizia sursei; suma
          rândurilor afișate poate diferi prin rotunjire de totalul afișat.
        </p>
      </section>
      <p className="text-xs">
        Structură orientată după <a className="underline" href={FORM9_SOURCE.url}>
          {FORM9_SOURCE.code}</a>. Nu se substituie Formularului nr. 9 aprobat,
        semnat sau verificării fiscale a investiției.
      </p>
    </main>
  );
}

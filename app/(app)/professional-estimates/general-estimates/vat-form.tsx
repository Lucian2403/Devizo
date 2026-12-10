"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { VAT_COST_COLUMNS } from "@/domain/professional-estimates/calculation/vat-2026";
import type { VatView } from "@/domain/professional-estimates/professional-vat.service";
import type { VatFormState } from "./vat-actions";

type FormAction = (state: VatFormState, data: FormData) => Promise<VatFormState>;

const selectClass = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const inputClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const columnLabels = {
  constructionWorks: "Lucrări de construcții",
  installationWorks: "Lucrări de montaj",
  equipmentFurnitureInventory: "Utilaj, mobilier și inventar",
  otherCosts: "Alte cheltuieli",
};

export function VatForm({
  action, view, valuationDate, currency, available,
}: {
  action: FormAction;
  view: VatView;
  valuationDate: string;
  currency: string;
  available: boolean;
}) {
  const [state, formAction] = useActionState<VatFormState, FormData>(action, null);
  const [pending, startTransition] = useTransition();
  const saved = view.savedDecision;
  const [mode, setMode] = useState<string>(saved?.mode ?? "");
  const [payerStatus, setPayerStatus] = useState<string>(saved?.payerStatus ?? "");
  const [priceBasis, setPriceBasis] = useState<string>(saved?.priceBasis ?? "");
  const eligible = valuationDate.startsWith("2026-") && currency === "MDL" && available;
  const taxable = mode === "standard_20";

  function submitWithoutReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    startTransition(() => formAction(values));
  }

  return (
    <form action={formAction} onSubmit={submitWithoutReset} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Evaluare TVA 2026, în MDL. Procentul standard se aplică exclusiv bazelor
        documentate, fără TVA inclus. Nu se stabilește automat totalul investiției.
      </p>
      <div className="space-y-2">
        <Label htmlFor="vatMode">Regimul TVA al operațiunii</Label>
        <select id="vatMode" name="mode" required className={selectClass}
          disabled={!eligible} value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="" disabled>Alegeți tratamentul justificat</option>
          <option value="standard_20">Impozabil — cotă-standard 20%</option>
          <option value="exempt_without_deduction">Scutit fără drept de deducere</option>
          <option value="exempt_with_deduction">Scutit cu drept de deducere</option>
          <option value="not_registered">Furnizor neînregistrat ca plătitor TVA</option>
          <option value="special_review">Cotă redusă / regim special — necesită verificare</option>
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="vatPayerStatus">Statutul fiscal confirmat</Label>
          <select id="vatPayerStatus" name="payerStatus" required value={payerStatus}
            onChange={(event) => setPayerStatus(event.target.value)} className={selectClass}
            disabled={!eligible}>
            <option value="" disabled>Selectați statutul</option>
            <option value="registered">Înregistrat ca plătitor TVA</option>
            <option value="not_registered">Neînregistrat ca plătitor TVA</option>
            <option value="unverified">Statut neverificat</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vatPriceBasis">TVA în prețurile folosite</Label>
          <select id="vatPriceBasis" name="priceBasis" required value={priceBasis}
            onChange={(event) => setPriceBasis(event.target.value)} className={selectClass}
            disabled={!eligible}>
            <option value="" disabled>Selectați tratamentul prețurilor</option>
            <option value="net_confirmed">Fără TVA — confirmat prin documente</option>
            <option value="vat_included">TVA deja inclus în unele prețuri</option>
            <option value="mixed_or_unknown">Prețuri mixte sau neverificate</option>
          </select>
        </div>
      </div>
      {taxable && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-medium">
            Alocarea bazei impozabile pe coloane (MDL, fără TVA)
          </p>
          <p className="text-xs text-muted-foreground">
            Fiecare sumă trebuie justificată separat și nu poate depăși coloana
            corespunzătoare din subtotalul cu rezervă. Nu copiați automat totalul.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {VAT_COST_COLUMNS.map((key) => (
              <div className="space-y-2" key={key}>
                <Label htmlFor={"vat-" + key}>{columnLabels[key]}</Label>
                <input id={"vat-" + key} name={key} required type="text"
                  inputMode="decimal" className={inputClass}
                  defaultValue={saved?.taxableBases?.[key] ?? "0"}
                  placeholder="0" />
              </div>
            ))}
          </div>
          {(payerStatus !== "registered" || priceBasis !== "net_confirmed") && (
            <p className="text-sm text-amber-800">
              Calculul de 20% va fi blocat până la confirmarea înregistrării
              și a prețurilor fără TVA, pentru a evita dublarea taxei.
            </p>
          )}
        </div>
      )}
      {mode && !taxable && (
        <div className="space-y-2">
          <Label htmlFor="vatLegalReference">Temeiul fiscal concret și perioada</Label>
          <textarea id="vatLegalReference" name="legalReference" required rows={2}
            className={inputClass} maxLength={4000}
            defaultValue={saved?.legalReference ?? ""}
            placeholder="Articol legal, act, confirmare fiscală; nu ajunge doar «scutit»" />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="vatEvidence">Document justificativ / proveniența sumelor</Label>
        <textarea id="vatEvidence" name="supportingDocument" required rows={2}
          maxLength={4000} className={inputClass}
          defaultValue={saved?.supportingDocument ?? ""}
          placeholder="Deviz, facturi, registre de prețuri, explicații privind baza impozabilă" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="vatBasisNote">Motivarea deciziei</Label>
        <textarea id="vatBasisNote" name="basisNote" required rows={2}
          maxLength={4000} className={inputClass}
          defaultValue={saved?.basisNote ?? ""}
          placeholder="Ce componente intră în baza TVA și ce componente au fost excluse" />
      </div>
      <p className="text-xs text-muted-foreground">
        SDNC nu este adăugat automat în baza TVA. Scutirea și neînregistrarea
        nu înseamnă că toate costurile investiției sunt lipsite de TVA nedeductibilă.
      </p>
      {state && ("error" in state
        ? <p role="alert" className="text-sm text-destructive">{state.error}</p>
        : <p role="status" className="text-sm text-emerald-700">{state.success}</p>)}
      <SubmitButton disabled={!eligible || !mode || pending} loading={pending}
        pendingLabel="Se salvează...">
        Salvează decizia TVA
      </SubmitButton>
    </form>
  );
}

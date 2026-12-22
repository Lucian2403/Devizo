"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ProjectFormState } from "../projects/actions";

export function ConstructionObjectForm({
  action,
}: {
  action: (state: ProjectFormState, formData: FormData) => Promise<ProjectFormState>;
}) {
  const [state, formAction] = useActionState<ProjectFormState, FormData>(action, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[2fr_1fr_2fr_auto] sm:items-end">
      <div className="space-y-1">
        <Label htmlFor="constructionObjectName">Obiect nou</Label>
        <Input id="constructionObjectName" name="name" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="constructionObjectCode">Cod</Label>
        <Input id="constructionObjectCode" name="code" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="constructionObjectAddress">Adresă</Label>
        <Input id="constructionObjectAddress" name="address" />
      </div>
      <SubmitButton size="sm" pendingLabel="Se adaugă…">
        Adaugă obiect
      </SubmitButton>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive sm:col-span-4">
          {state.error}
        </p>
      )}
    </form>
  );
}
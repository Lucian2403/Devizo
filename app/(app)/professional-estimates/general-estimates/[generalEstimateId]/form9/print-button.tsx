"use client";

import { Button } from "@/components/ui/button";

export function PrintForm9Button() {
  return (
    <Button type="button" onClick={() => window.print()} className="no-print">
      Imprimă / Salvează ca PDF
    </Button>
  );
}

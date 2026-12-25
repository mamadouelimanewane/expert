"use client";

import { Presentation } from "lucide-react";
import { DemosOffres } from "@/components/backoffice/DemosOffres";

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Presentation /> Cabinets de démonstration</h1>
        <p className="page-subtitle">Six sociétés témoins fictives, deux par offre (un cabinet comptable et une entreprise), séparées de tous les autres comptes. À remettre à zéro le matin de chaque démonstration. Aussi accessibles depuis le <a className="underline" href="/backoffice">back-office</a>.</p>
      </div>
      <DemosOffres />
    </div>
  );
}

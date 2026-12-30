"use client";

import { useEffect, useState } from "react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { appel, SelecteurClient, type ClientCourt } from "@/components/financement/ui";
import { PlanActions } from "@/components/conseil/PlanActions";

export default function RecommandationsPage() {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  useEffect(() => { appel<{ clients: ClientCourt[] }>("/api/conseil/recommandations?source=CONSEIL").then((r) => setClients(r.clients)).catch(() => {}); }, []);
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Suivi des recommandations" description="Chaque conseil devient une action, avec responsable et échéance. Rendez-la visible (œil) pour que le client la retrouve dans l'onglet « Plan d'actions » de son portail, indique où il en est et laisse un commentaire. Les recommandations du diagnostic, de l'audit social et de l'audit interne apparaissent aussi ici." />
      <div className="apix-card mb-4 p-4"><SelecteurClient clients={clients} valeur={clientId} onChange={setClientId} vide="Tous les dossiers" /></div>
      <PlanActions clientId={clientId} sources={["CONSEIL", "DIAGNOSTIC", "AUDIT_SOCIAL", "AUDIT_INTERNE"]} sourceCreation="CONSEIL" />
    </div>
  );
}

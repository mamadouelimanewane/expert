"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, Mail, RotateCw, UserCircle, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { TYPES_DEMANDE_SALARIE } from "@/lib/payroll/espace-salarie";

// Espace salarié, côté cabinet : ouvrir les accès des salariés d'un dossier,
// leur envoyer le lien, et traiter leurs demandes (congés, attestations,
// corrections, avances).

type Salarie = { id: string; firstName: string; lastName: string; position: string | null; email: string | null; phone: string | null; espaceActif: boolean | null; espaceOuvertAt: string | null; lien: string | null };
type Demande = { id: string; employeeId: string; type: keyof typeof TYPES_DEMANDE_SALARIE; message: string; du: string | null; au: string | null; statut: string; reponse: string | null; createdAt: string };

export default function EspaceSalariesPage() {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [d, setD] = useState<{ salaries: Salarie[]; demandes: Demande[]; emailConfigure: boolean } | null>(null);
  const [reponses, setReponses] = useState<Record<string, string>>({});
  const [occupe, setOccupe] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json()).then((x) => setClients((x.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);
  const charger = useCallback(async () => {
    if (!clientId) return;
    const r = await fetch(`/api/payroll/espace-salaries?clientId=${clientId}`); const x = await r.json();
    if (r.ok) setD(x); else toast.error(x.error);
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const agir = async (employeeId: string, action: "activer" | "desactiver" | "renouveler" | "inviter") => {
    setOccupe(employeeId + action);
    try {
      const r = await fetch("/api/payroll/espace-salaries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ employeeId, action }) });
      const x = await r.json();
      if (!r.ok) { toast.error(x.error); if (x.lien) navigator.clipboard.writeText(x.lien).catch(() => {}); }
      else { toast.success(action === "inviter" ? "Invitation envoyée par e-mail." : action === "desactiver" ? "Accès désactivé." : "Lien prêt (copié)."); if (x.lien && action !== "inviter") navigator.clipboard.writeText(x.lien).catch(() => {}); }
      charger();
    } finally { setOccupe(null); }
  };
  const traiter = async (id: string, statut: "TRAITEE" | "REFUSEE") => {
    const r = await fetch("/api/payroll/espace-salaries", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, statut, reponse: reponses[id] || undefined }) });
    if (r.ok) { toast.success("Réponse envoyée au salarié."); charger(); } else toast.error((await r.json()).error);
  };
  const nom = (id: string) => { const s = d?.salaries.find((x) => x.id === id); return s ? `${s.firstName} ${s.lastName}` : "Salarié"; };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><UserCircle /> Espace salarié</h1>
        <p className="page-subtitle">Chaque salarié reçoit un lien personnel : ses bulletins validés, un relevé de salaires imprimable, et ses demandes (congé, attestation, correction, avance) qui arrivent ici. Moins d&apos;appels au cabinet, moins de bulletins à renvoyer.</p>
      </div>
      <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm min-w-64"><option value="">Dossier employeur…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>

      {d && (
        <>
          <div className="apix-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Salarié</th><th className="p-2">Contact</th><th className="p-2">Espace</th><th className="p-2"></th></tr></thead>
              <tbody>{d.salaries.map((s) => (
                <tr key={s.id} className="border-b border-border">
                  <td className="p-2"><p className="font-medium">{s.firstName} {s.lastName}</p><p className="text-xs text-muted-foreground">{s.position}</p></td>
                  <td className="p-2 text-xs">{s.email ?? "—"}<br />{s.phone ?? ""}</td>
                  <td className="p-2 text-xs">{s.espaceActif ? <span className="font-semibold text-[#065F46]">Ouvert{s.espaceOuvertAt ? ` · consulté le ${new Date(s.espaceOuvertAt).toLocaleDateString("fr-FR")}` : " · jamais consulté"}</span> : <span className="text-muted-foreground">Fermé</span>}</td>
                  <td className="p-2 whitespace-nowrap">
                    {!s.espaceActif ? <button onClick={() => agir(s.id, "activer")} className="apix-btn-primary text-xs">{occupe === s.id + "activer" ? <Loader2 className="h-3 w-3 animate-spin" /> : "Ouvrir l'accès"}</button> : (
                      <div className="flex gap-1">
                        {s.lien && <button title="Copier le lien" onClick={() => { navigator.clipboard.writeText(s.lien!); toast.success("Lien copié : envoyez-le par WhatsApp ou SMS."); }} className="rounded p-1.5 hover:bg-muted"><Copy size={15} /></button>}
                        <button title="Envoyer par e-mail" disabled={!s.email || !d.emailConfigure} onClick={() => agir(s.id, "inviter")} className="rounded p-1.5 hover:bg-muted disabled:opacity-30"><Mail size={15} /></button>
                        <button title="Nouveau lien (l'ancien ne marche plus)" onClick={() => agir(s.id, "renouveler")} className="rounded p-1.5 hover:bg-muted"><RotateCw size={15} /></button>
                        <button title="Fermer l'accès" onClick={() => agir(s.id, "desactiver")} className="rounded p-1.5 hover:bg-muted text-[#991B1B]"><X size={15} /></button>
                      </div>
                    )}
                  </td>
                </tr>))}
                {!d.salaries.length && <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">Aucun salarié dans ce dossier (Paie &amp; Social).</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="apix-card p-4 space-y-3">
            <h2 className="font-semibold">Demandes des salariés ({d.demandes.filter((x) => x.statut === "OUVERTE").length} en attente)</h2>
            {d.demandes.length === 0 && <p className="text-sm text-muted-foreground">Aucune demande.</p>}
            {d.demandes.map((x) => (
              <div key={x.id} className="border-t border-border pt-2 text-sm">
                <p><b>{nom(x.employeeId)}</b> · {TYPES_DEMANDE_SALARIE[x.type] ?? x.type}{x.du ? ` · du ${x.du} au ${x.au}` : ""} · <span className="text-xs text-muted-foreground">{new Date(x.createdAt).toLocaleDateString("fr-FR")}</span></p>
                <p className="text-muted-foreground">{x.message}</p>
                {x.statut === "OUVERTE" ? (
                  <div className="mt-1 flex gap-2">
                    <input value={reponses[x.id] ?? ""} onChange={(e) => setReponses({ ...reponses, [x.id]: e.target.value })} placeholder="Réponse au salarié (facultatif)" className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-sm" />
                    <button onClick={() => traiter(x.id, "TRAITEE")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs"><Check size={13} /> Accepter / traité</button>
                    <button onClick={() => traiter(x.id, "REFUSEE")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-[#991B1B]"><X size={13} /> Refuser</button>
                  </div>
                ) : <p className="text-xs">{x.statut === "TRAITEE" ? "Traitée" : "Refusée"}{x.reponse ? ` — « ${x.reponse} »` : ""}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

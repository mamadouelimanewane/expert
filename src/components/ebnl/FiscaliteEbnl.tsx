"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Save } from "lucide-react";
import { toast } from "@/lib/toast";

type Point = { niveau: "OK" | "ATTENTION" | "BLOQUANT"; sujet: string; message: string; source?: string };
const d10 = (v?: string | null) => (v ? v.slice(0, 10) : "");

// Fiche fiscale d'une association / ONG au Sénégal, avec le contrôle des règles et leurs sources.
export function FiscaliteEbnl({ clientId }: { clientId: string }) {
  const [fiche, setFiche] = useState<Record<string, string | boolean>>({ statut: "ASSOCIATION_DECLAREE" });
  const [controle, setControle] = useState<Point[]>([]);
  const [ca, setCa] = useState(""); const [donSimule, setDonSimule] = useState("");
  useEffect(() => { fetch(`/api/ebnl/fiche?clientId=${clientId}`).then((r) => r.json()).then((d) => { const x = d.fiche ?? {}; setFiche({ statut: x.statut ?? "ASSOCIATION_DECLAREE", dateDeclaration: d10(x.dateDeclaration), dateAgrement: d10(x.dateAgrement), numeroAgrement: x.numeroAgrement ?? "", arreteDons: !!x.arreteDons, programmeDebut: d10(x.programmeDebut), programmeFin: d10(x.programmeFin), activitesLucratives: !!x.activitesLucratives }); setControle(d.controle ?? []); }).catch(() => {}); }, [clientId]);
  const enregistrer = async () => {
    const r = await fetch("/api/ebnl/fiche", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, ...fiche }) });
    const d = await r.json(); if (!r.ok) { toast.error(d.error); return; } setControle(d.controle); toast.success("Fiche enregistrée");
  };
  const set = (k: string, v: string | boolean) => setFiche({ ...fiche, [k]: v });
  const plafond = (Number(ca) || 0) * 0.005; const don = Number(donSimule) || 0;
  const champ = "mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
  const icone = (n: Point["niveau"]) => n === "OK" ? <CheckCircle2 size={16} className="text-[#065F46]" /> : n === "ATTENTION" ? <AlertTriangle size={16} className="text-[#B45309]" /> : <XCircle size={16} className="text-[#B91C1C]" />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="apix-card space-y-3 p-5 text-sm">
        <p className="font-semibold">Statut juridique et fiscal</p>
        <label className="block">Statut<select value={String(fiche.statut)} onChange={(e) => set("statut", e.target.value)} className={champ}><option value="ASSOCIATION_DECLAREE">Association déclarée</option><option value="ONG_AGREEE">ONG agréée</option><option value="RUP">Association reconnue d&apos;utilité publique</option><option value="FONDATION_RUP">Fondation ou waqf reconnu d&apos;utilité publique</option><option value="AUTRE">Autre (ordre professionnel, culte, projet…)</option></select></label>
        <label className="block">Date de déclaration (récépissé)<input type="date" value={String(fiche.dateDeclaration ?? "")} onChange={(e) => set("dateDeclaration", e.target.value)} className={champ} /></label>
        {fiche.statut === "ONG_AGREEE" && (<>
          <div className="grid grid-cols-2 gap-2"><label className="block">Date de l&apos;agrément<input type="date" value={String(fiche.dateAgrement ?? "")} onChange={(e) => set("dateAgrement", e.target.value)} className={champ} /></label><label className="block">N° de l&apos;arrêté<input value={String(fiche.numeroAgrement ?? "")} onChange={(e) => set("numeroAgrement", e.target.value)} className={champ} /></label></div>
          <div className="grid grid-cols-2 gap-2"><label className="block">Programme approuvé du<input type="date" value={String(fiche.programmeDebut ?? "")} onChange={(e) => set("programmeDebut", e.target.value)} className={champ} /></label><label className="block">au<input type="date" value={String(fiche.programmeFin ?? "")} onChange={(e) => set("programmeFin", e.target.value)} className={champ} /></label></div>
        </>)}
        <label className="flex items-start gap-2"><input type="checkbox" checked={!!fiche.arreteDons} onChange={(e) => set("arreteDons", e.target.checked)} className="mt-1" /><span>Désignée par arrêté du ministre des Finances (dons déductibles chez les donateurs)</span></label>
        <label className="flex items-start gap-2"><input type="checkbox" checked={!!fiche.activitesLucratives} onChange={(e) => set("activitesLucratives", e.target.checked)} className="mt-1" /><span>Exerce aussi des activités lucratives (ventes, prestations hors objet)</span></label>
        <button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-1"><Save size={14} /> Enregistrer et contrôler</button>
      </div>
      <div className="space-y-4">
        <div className="apix-card space-y-3 p-5 text-sm">
          <p className="font-semibold">Contrôle des règles (Sénégal)</p>
          {controle.map((p, i) => <div key={i} className="flex gap-2"><span className="mt-0.5">{icone(p.niveau)}</span><div><b>{p.sujet}.</b> {p.message}{p.source && <p className="mt-1 text-xs text-muted-foreground">{p.source}</p>}</div></div>)}
        </div>
        <div className="apix-card space-y-2 p-5 text-sm">
          <p className="font-semibold">Déduction chez une entreprise donatrice</p>
          <div className="grid grid-cols-2 gap-2"><label>Chiffre d&apos;affaires du donateur<input value={ca} onChange={(e) => setCa(e.target.value)} className={champ} /></label><label>Montant du don<input value={donSimule} onChange={(e) => setDonSimule(e.target.value)} className={champ} /></label></div>
          {ca && <p>Plafond (0,5 % du chiffre d&apos;affaires) : <b>{Math.round(plafond).toLocaleString("fr-FR")} F</b>{don > 0 && <> · déductible : <b>{Math.round(Math.min(don, plafond)).toLocaleString("fr-FR")} F</b>{don > plafond && ` · non déductible : ${Math.round(don - plafond).toLocaleString("fr-FR")} F`}</>}.{!fiche.arreteDons && " Attention : l'entité n'étant pas désignée par arrêté, ce don ne serait pas déductible."}</p>}
          <p className="text-xs text-muted-foreground">Taux et conditions à vérifier dans le Code général des impôts en vigueur et la dernière loi de finances.</p>
        </div>
      </div>
    </div>
  );
}

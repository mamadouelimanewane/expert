"use client";
import { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "@/lib/toast";

type LC = { compte: string; intitule: string; n: number; n1: number };
type LI = { compte: string; intitule: string; ouverture: number; augmentations: number; diminutions: number; cloture: number };
type LB = { code: string; libelle: string; budget: number; decaissement: number; engagement: number; realisation: number; disponible: number; taux: number };
type Note = { numero: string; titre: string; type: string; sansObjet: boolean; sens?: string; texte?: string; modifie?: boolean; lignes?: (LC | LI)[]; total?: Record<string, number>; variation?: number; libelles?: { aug: string; dim: string }; indicateurs?: { libelle: string; valeur: number; unite: string }[]; budget?: LB[] };
const f = (n?: number) => (n === undefined ? "" : Math.round(n).toLocaleString("fr-FR"));
const th = "p-2 text-right";

// Notes annexes SYCEBNL : notes chiffrées tirées des écritures, notes rédigées enregistrées par exercice.
export function NotesAnnexes({ clientId, annee }: { clientId: string; annee: number }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [voirVides, setVoirVides] = useState(false);
  const [textes, setTextes] = useState<Record<string, string>>({});
  const charger = useCallback(() => fetch(`/api/ebnl/notes?clientId=${clientId}&annee=${annee}`).then((r) => r.json()).then((d) => { setNotes(d.notes ?? []); setTextes(Object.fromEntries((d.notes ?? []).filter((n: Note) => n.type === "TEXTE").map((n: Note) => [n.numero, n.texte ?? ""]))); }).catch(() => setNotes([])), [clientId, annee]);
  useEffect(() => { setNotes(null); charger(); }, [charger]);
  const enregistrer = async (numero: string) => {
    const r = await fetch("/api/ebnl/notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, annee, numero, texte: textes[numero] ?? "" }) });
    if (r.ok) { toast.success(`Note ${numero} enregistrée`); charger(); } else toast.error((await r.json()).error ?? "Erreur");
  };
  if (!notes) return <p className="apix-card p-4 text-sm text-muted-foreground">Chargement des notes annexes…</p>;
  const affichees = notes.filter((n) => voirVides || !n.sansObjet);
  const sansObjet = notes.filter((n) => n.sansObjet).map((n) => n.numero);
  return (
    <div className="apix-card space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">Notes annexes · exercice {annee}</p>
        <label className="flex items-center gap-2 text-xs print:hidden"><input type="checkbox" checked={voirVides} onChange={(e) => setVoirVides(e.target.checked)} /> Afficher les notes sans objet</label></div>
      {sansObjet.length > 0 && !voirVides && <p className="text-xs text-muted-foreground">Notes sans objet cet exercice, non jointes : {sansObjet.join(", ")}.</p>}
      {affichees.map((n) => (
        <div key={n.numero} className="break-inside-avoid border-t border-border pt-3">
          <p className="mb-2 text-sm font-bold">Note {n.numero} · {n.titre}</p>
          {n.type === "TEXTE" && <div className="space-y-2"><textarea value={textes[n.numero] ?? ""} onChange={(e) => setTextes({ ...textes, [n.numero]: e.target.value })} rows={Math.max(2, (textes[n.numero] ?? "").split("\n").length)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm print:border-0" />
            <button onClick={() => enregistrer(n.numero)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs print:hidden"><Save size={12} /> Enregistrer{n.modifie ? "" : " (texte proposé)"}</button></div>}
          {n.type === "COMPTES" && <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Compte</th><th className="p-2">Intitulé</th><th className={th}>Exercice {annee}</th><th className={th}>Exercice {annee - 1}</th><th className={th}>Variation</th></tr></thead>
            <tbody>{(n.lignes as LC[]).map((l) => <tr key={l.compte} className="border-b border-border"><td className="p-2">{l.compte}</td><td className="p-2">{l.intitule}</td><td className={th}>{f(l.n)}</td><td className={th}>{f(l.n1)}</td><td className={th}>{f(l.n - l.n1)}</td></tr>)}
              <tr className="bg-muted/50 font-bold"><td className="p-2" colSpan={2}>Total{n.sens === "M" ? " (+ débiteur, − créditeur)" : ""}</td><td className={th}>{f(n.total?.n)}</td><td className={th}>{f(n.total?.n1)}</td><td className={th}>{f(n.variation)}</td></tr></tbody></table>}
          {n.type === "IMMOBILISATIONS" && <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Compte</th><th className="p-2">Intitulé</th><th className={th}>Début d&apos;exercice</th><th className={th}>{n.libelles?.aug}</th><th className={th}>{n.libelles?.dim}</th><th className={th}>Fin d&apos;exercice</th></tr></thead>
            <tbody>{(n.lignes as LI[]).map((l) => <tr key={l.compte} className="border-b border-border"><td className="p-2">{l.compte}</td><td className="p-2">{l.intitule}</td><td className={th}>{f(l.ouverture)}</td><td className={th}>{f(l.augmentations)}</td><td className={th}>{f(l.diminutions)}</td><td className={th}>{f(l.cloture)}</td></tr>)}
              <tr className="bg-muted/50 font-bold"><td className="p-2" colSpan={2}>Total</td><td className={th}>{f(n.total?.ouverture)}</td><td className={th}>{f(n.total?.augmentations)}</td><td className={th}>{f(n.total?.diminutions)}</td><td className={th}>{f(n.total?.cloture)}</td></tr></tbody></table>}
          {n.type === "INDICATEURS" && <table className="w-full text-sm"><tbody>{n.indicateurs?.map((i) => <tr key={i.libelle} className="border-b border-border"><td className="p-2">{i.libelle}</td><td className={th}>{i.unite === "%" ? `${i.valeur} %` : `${f(i.valeur)} F`}</td></tr>)}</tbody></table>}
          {n.type === "BUDGET" && <><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Projet</th><th className={th}>Budget (1)</th><th className={th}>Décaissement (2)</th><th className={th}>Engagement (3)</th><th className={th}>Réalisation (4 = 2 + 3)</th><th className={th}>Crédit disponible (5 = 1 − 4)</th><th className={th}>Exécution (4 / 1)</th></tr></thead>
            <tbody>{n.budget?.map((b) => <tr key={b.code} className="border-b border-border"><td className="p-2">{b.code}</td><td className="p-2">{b.libelle}</td><td className={th}>{f(b.budget)}</td><td className={th}>{f(b.decaissement)}</td><td className={th}>{f(b.engagement)}</td><td className={th}>{f(b.realisation)}</td><td className={`${th} ${b.disponible < 0 ? "font-bold text-[#B91C1C]" : ""}`}>{f(b.disponible)}</td><td className={th}>{b.taux} %</td></tr>)}</tbody></table>
            <p className="mt-1 text-xs text-muted-foreground">Budget global de chaque projet ; décaissements de l&apos;exercice ; engagements non payés saisis sur le budget du projet.</p></>}
        </div>
      ))}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Plus, Printer, ShieldAlert } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Sources, Vide, type Ton } from "@/components/financement/ui";
import type { ControleVisa, EtatControle, PointVisa } from "@/lib/fiscalite/visa-ci";
import { toast } from "@/lib/toast";

// Mission de visa des états financiers (Côte d'Ivoire) : programme de contrôles, points relevés, attestation.

type Ligne = { id: string; clientId: string; client: string; exercice: number; statut: string; viseLe: string | null; pct: number; anomalies: number; pointsOuverts: number; bloquants: number };
type Liste = { sources: { libelle: string; url: string }[]; concernes: { id: string; nom: string; formeJuridique: string | null; regime: string | null }[]; missions: Ligne[] };
type Auto = { id: string; titre: string; gravite: string; ok: boolean; detail: string };
type Detail = {
  mission: { id: string; exercice: number; statut: string; controles: Record<string, { etat: EtatControle; note?: string }> | null; points: PointVisa[] | null; conclusion: string | null; viseLe: string | null; empreinte: string | null };
  client: string; programme: ControleVisa[]; avancement: { faits: number; total: number; pct: number; peutViser: boolean }; obstacles: string[];
  automatiques: { lignes: number; controles: Auto[] } | null; attestation: string | null; conclusionParDefaut: string; peutSigner: boolean;
};
const STATUT: Record<string, [string, Ton]> = { EN_COURS: ["En cours", "ambre"], PRET: ["Prêt à viser", "bleu"], VISE: ["Visé", "vert"], REFUSE: ["Visa refusé", "rouge"] };
const ETATS: [EtatControle, string][] = [["A_FAIRE", "À faire"], ["OK", "Sans anomalie"], ["ANOMALIE", "Anomalie"], ["SANS_OBJET", "Sans objet"]];

export default function VisaPage() {
  const [l, setL] = useState<Liste | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [d, setD] = useState<Detail | null>(null);
  const [ouvrir, setOuvrir] = useState({ clientId: "", exercice: String(new Date().getFullYear() - 1) });
  const [point, setPoint] = useState({ texte: "", gravite: "SIGNIFICATIF" });
  const [conclusion, setConclusion] = useState("");

  const chargerListe = useCallback(() => { appel<Liste>("/api/fiscalite/visa").then(setL).catch((e) => toast.error(e.message)); }, []);
  const chargerDetail = useCallback((id: string) => { appel<Detail>(`/api/fiscalite/visa/${id}`).then((x) => { setD(x); setConclusion(x.mission.conclusion ?? x.conclusionParDefaut); }).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { chargerListe(); }, [chargerListe]);
  useEffect(() => { if (sel) chargerDetail(sel); else setD(null); }, [sel, chargerDetail]);

  const creer = async () => {
    try {
      const r = await appel<{ mission: { id: string } }>("/api/fiscalite/visa", { method: "POST", body: JSON.stringify({ clientId: ouvrir.clientId, exercice: Number(ouvrir.exercice) }) });
      chargerListe(); setSel(r.mission.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const maj = async (corps: Record<string, unknown>, ok?: string) => {
    if (!sel) return;
    try { await appel(`/api/fiscalite/visa/${sel}`, { method: "PUT", body: JSON.stringify(corps) }); if (ok) toast.success(ok); chargerDetail(sel); chargerListe(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const imprimer = () => {
    if (!d?.attestation) return;
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    const pre = w.document.createElement("pre");
    pre.style.cssText = "font-family:Georgia,serif;white-space:pre-wrap;font-size:14px;line-height:1.6;padding:40px";
    pre.textContent = `${d.attestation}\n\nEmpreinte SHA-256 : ${d.mission.empreinte ?? ""}`;
    w.document.body.appendChild(pre);
    w.print();
  };

  const verrou = d?.mission.statut === "VISE";
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Fiscalité · Côte d'Ivoire"
        titre="Mission de visa des états financiers"
        description="Les sociétés qui ne sont pas soumises à la certification d'un commissaire aux comptes font viser leurs états financiers par un expert-comptable inscrit à l'Ordre avant le dépôt. Cet écran suit la mission : programme de contrôles, points relevés, conclusion et attestation. Il complète les diligences de l'Ordre sans les remplacer."
      />
      {!l ? <LoadingState label="Chargement…" /> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <aside className="space-y-4">
            <div className="apix-card space-y-3 p-4">
              <p className="text-sm font-semibold">Ouvrir une mission</p>
              <label className="block text-sm font-medium">Dossier<select className={champ} value={ouvrir.clientId} onChange={(e) => setOuvrir({ ...ouvrir, clientId: e.target.value })}><option value="">Choisir…</option>{l.concernes.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.formeJuridique ? ` (${c.formeJuridique})` : ""}</option>)}</select></label>
              <label className="block text-sm font-medium">Exercice<input className={champ} inputMode="numeric" value={ouvrir.exercice} onChange={(e) => setOuvrir({ ...ouvrir, exercice: e.target.value })} /></label>
              <button type="button" className="apix-btn inline-flex items-center gap-1" disabled={!ouvrir.clientId} onClick={creer}><Plus className="h-4 w-4" /> Ouvrir</button>
              <p className="text-xs text-muted-foreground">{l.concernes.length} dossier(s) ivoirien(s) sans commissaire aux comptes renseigné.</p>
            </div>
            <div className="apix-card p-0">
              {l.missions.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Aucune mission ouverte.</p> : (
                <ul>{l.missions.map((m) => (
                  <li key={m.id}><button type="button" onClick={() => setSel(m.id)} className={`w-full border-b border-border/60 p-3 text-left text-sm hover:bg-muted/50 ${sel === m.id ? "bg-muted" : ""}`}>
                    <span className="font-medium">{m.client}</span> · {m.exercice}
                    <span className="mt-1 flex flex-wrap items-center gap-2"><Pastille ton={STATUT[m.statut]?.[1] ?? "gris"}>{STATUT[m.statut]?.[0] ?? m.statut}</Pastille><span className="text-xs text-muted-foreground">{m.pct} %{m.bloquants ? ` · ${m.bloquants} bloquant(s)` : ""}</span></span>
                  </button></li>
                ))}</ul>
              )}
            </div>
          </aside>
          <section className="lg:col-span-2">
            {!sel ? <Vide>Choisissez ou ouvrez une mission.</Vide> : !d ? <LoadingState label="Chargement de la mission…" /> : (
              <div className="space-y-4">
                <div className="apix-card flex flex-wrap items-center justify-between gap-3 p-5">
                  <div><h2 className="text-lg font-semibold">{d.client} — exercice {d.mission.exercice}</h2><p className="text-sm text-muted-foreground">{d.avancement.faits} / {d.avancement.total} contrôles faits</p></div>
                  <div className="flex items-center gap-2"><div className="h-2 w-32 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${d.avancement.pct}%` }} /></div><Pastille ton={STATUT[d.mission.statut]?.[1] ?? "gris"}>{STATUT[d.mission.statut]?.[0]}</Pastille></div>
                </div>

                {d.automatiques ? (
                  <div className="apix-card p-5">
                    <p className="mb-2 text-sm font-semibold">Contrôles automatiques sur la balance de l&apos;exercice ({d.automatiques.lignes.toLocaleString("fr-FR")} lignes validées)</p>
                    <ul className="space-y-1 text-sm">{d.automatiques.controles.map((c) => <li key={c.id} className="flex gap-2"><span className={c.ok ? "text-emerald-600" : c.gravite === "BLOQUANT" ? "text-rose-600" : "text-amber-600"}>{c.ok ? "✓" : "!"}</span><span><span className="font-medium">{c.titre}</span> — <span className="text-muted-foreground">{c.detail}</span></span></li>)}</ul>
                  </div>
                ) : <Vide>Pas d&apos;écritures validées pour cet exercice dans Cabinet 360 : les contrôles se font sur les documents fournis.</Vide>}

                <div className="apix-card overflow-x-auto p-0">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Contrôle</th><th className="p-3">État</th><th className="p-3">Note</th></tr></thead>
                    <tbody>{d.programme.map((c) => {
                      const v = d.mission.controles?.[c.cle];
                      return (
                        <tr key={c.cle} className="border-b border-border/60 align-top">
                          <td className="p-3"><span className="text-xs text-muted-foreground">{c.cycle}</span><span className="block font-medium">{c.libelle}</span><span className="block text-xs text-muted-foreground">{c.aide}</span></td>
                          <td className="p-3"><select aria-label={`État : ${c.libelle}`} disabled={verrou} className={`rounded-md border px-2 py-1 text-xs ${v?.etat === "ANOMALIE" ? "border-rose-400" : "border-border"} bg-background`} value={v?.etat ?? "A_FAIRE"} onChange={(e) => maj({ controle: { cle: c.cle, etat: e.target.value } })}>{ETATS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
                          <td className="p-3"><input aria-label={`Note : ${c.libelle}`} disabled={verrou} className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs" defaultValue={v?.note ?? ""} onBlur={(e) => e.target.value !== (v?.note ?? "") && maj({ controle: { cle: c.cle, etat: v?.etat ?? "A_FAIRE", note: e.target.value } })} /></td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                </div>

                <div className="apix-card space-y-3 p-5">
                  <p className="text-sm font-semibold">Points relevés</p>
                  {(d.mission.points ?? []).length === 0 && <p className="text-sm text-muted-foreground">Aucun point relevé.</p>}
                  <ul className="space-y-2">{(d.mission.points ?? []).map((p) => (
                    <li key={p.id} className="rounded-lg border border-border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2"><span><Pastille ton={p.gravite === "BLOQUANT" ? "rouge" : p.gravite === "SIGNIFICATIF" ? "ambre" : "gris"}>{p.gravite === "BLOQUANT" ? "Bloquant" : p.gravite === "SIGNIFICATIF" ? "Significatif" : "Mineur"}</Pastille> <span className={`ml-1 ${p.resolu ? "line-through text-muted-foreground" : ""}`}>{p.texte}</span></span>
                        <label className="flex items-center gap-1 text-xs"><input type="checkbox" disabled={verrou} className="h-4 w-4" checked={p.resolu} onChange={(e) => maj({ majPoint: { id: p.id, resolu: e.target.checked } })} /> Résolu</label></div>
                      <input aria-label="Réponse du client" disabled={verrou} className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 text-xs" placeholder="Réponse ou correction apportée" defaultValue={p.reponse ?? ""} onBlur={(e) => e.target.value !== (p.reponse ?? "") && maj({ majPoint: { id: p.id, reponse: e.target.value } })} />
                    </li>
                  ))}</ul>
                  {!verrou && <div className="flex flex-wrap gap-2"><input className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" placeholder="Nouveau point" value={point.texte} onChange={(e) => setPoint({ ...point, texte: e.target.value })} /><select aria-label="Gravité" className="rounded-lg border border-border bg-background px-2 text-sm" value={point.gravite} onChange={(e) => setPoint({ ...point, gravite: e.target.value })}><option value="MINEUR">Mineur</option><option value="SIGNIFICATIF">Significatif</option><option value="BLOQUANT">Bloquant</option></select><button type="button" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm" disabled={!point.texte.trim()} onClick={() => { maj({ ajouterPoint: point }); setPoint({ texte: "", gravite: "SIGNIFICATIF" }); }}>Ajouter</button></div>}
                </div>

                <div className="apix-card space-y-3 p-5">
                  <p className="text-sm font-semibold">Conclusion et attestation</p>
                  <textarea className={champ} rows={4} disabled={verrou} value={conclusion} onChange={(e) => setConclusion(e.target.value)} onBlur={() => conclusion !== (d.mission.conclusion ?? d.conclusionParDefaut) && maj({ conclusion })} />
                  <p className="text-xs text-muted-foreground">Texte proposé à adapter : l&apos;expert-comptable reste seul juge de sa conclusion.</p>
                  {d.obstacles.length > 0 && !verrou && <ul className="space-y-1 text-sm text-amber-800 dark:text-amber-200">{d.obstacles.map((o) => <li key={o} className="flex gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> {o}</li>)}</ul>}
                  {d.peutSigner ? (
                    <div className="flex flex-wrap gap-2">
                      {!verrou && <button type="button" className="apix-btn inline-flex items-center gap-1" disabled={!d.avancement.peutViser} onClick={() => maj({ action: "VISER", conclusion }, "Mission visée : attestation émise.")}><BadgeCheck className="h-4 w-4" /> Viser et émettre l&apos;attestation</button>}
                      {!verrou && <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm" onClick={() => confirm("Refuser le visa pour cet exercice ?") && maj({ action: "REFUSER" })}>Refuser le visa</button>}
                      {verrou && <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm" onClick={() => confirm("Rouvrir la mission annule l'attestation émise. Continuer ?") && maj({ action: "ROUVRIR" })}>Rouvrir la mission</button>}
                    </div>
                  ) : <p className="text-xs text-muted-foreground">Seul un expert-comptable du cabinet peut viser la mission.</p>}
                  {d.attestation && (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-50/50 p-4 dark:bg-emerald-900/10">
                      <pre className="whitespace-pre-wrap font-serif text-sm leading-relaxed">{d.attestation}</pre>
                      <p className="mt-3 break-all text-xs text-muted-foreground">Visé le {dateFr(d.mission.viseLe)} · empreinte SHA-256 : {d.mission.empreinte}</p>
                      <button type="button" className="mt-3 inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm" onClick={imprimer}><Printer className="h-4 w-4" /> Imprimer</button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      <Sources sources={l?.sources ?? []} />
    </div>
  );
}

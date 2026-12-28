"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, FileText, Trash2, Upload } from "lucide-react";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, fcfa, Message } from "@/components/rh/ui";
import { confirmer } from "@/components/ui/Confirmation";

type Doc = { id: string; categorie: string; titre: string; nomFichier: string; taille: number; dateDocument: string | null; dateExpiration: string | null; visibleCollaborateur: boolean; createdAt: string };
type Formation = { id: string; intitule: string; organisme: string | null; categorie: string | null; debut: string | null; fin: string | null; heures: number; cout: number; statut: string; competences: string[] };
type Evaluation = { id: string; libelle: string; periodeDebut: string; periodeFin: string; dateEntretien: string | null; noteGlobale: number | null; statut: string };
type Item = { id: string; libelle: string };
type Comp = { code: string; libelle: string; domaine: string };
type Dossier = {
  droits: { direction: boolean; soiMeme: boolean; encadrant: boolean; gestion: boolean };
  user: { id: string; firstName: string; lastName: string; email: string; role: string };
  annee: number;
  employe: { position: string | null; niveau: string | null; typeContrat: string | null; dateEmbauche: string | null; dateFinContrat: string | null; finPeriodeEssai: string | null; dateSortie: string | null; baseSalary?: number; stagiaireExpertise: boolean } | null;
  alertes: { niveau: string; message: string }[];
  conges: { solde: number; acquis: number; pris: number; enAttente: number; tauxManquant: boolean };
  documents: Doc[]; expirations: { titre: string; jours: number }[];
  formations: Formation[]; bilanFormation: { heures: number; cout: number; prevues: number; objectif: number | null; atteinte: number | null };
  evaluations: Evaluation[];
  competences: Record<string, number>; cibles: Record<string, number>; ecarts: (Comp & { actuel: number; cible: number; ecart: number })[];
  parcours: { ARRIVEE?: Record<string, { le: string }>; DEPART?: Record<string, { le: string }> };
  avancement: Record<"ARRIVEE" | "DEPART", { faits: number; total: number; pct: number }>;
  notes?: string;
  referentiel: { competences: Comp[]; echelle: string[]; categoriesDocuments: string[]; checklistArrivee: Item[]; checklistDepart: Item[]; heuresFormationAnnuelles: number | null };
};
const ONGLETS = [["synthese", "Synthèse"], ["documents", "Documents"], ["competences", "Compétences"], ["formations", "Formations"], ["evaluations", "Entretiens"], ["parcours", "Arrivée et départ"]] as const;
const STATUT_F: Record<string, string> = { DEMANDEE: "Demandée", PLANIFIEE: "Planifiée", REALISEE: "Réalisée", ANNULEE: "Annulée" };
const STATUT_E: Record<string, string> = { BROUILLON: "En préparation", PARTAGEE: "Partagé", ACCEPTEE: "Clos" };

export default function DossierCollaborateurPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const [d, setD] = useState<Dossier | null>(null);
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number][0]>("synthese");
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [comp, setComp] = useState<Record<string, number>>({});
  const [cib, setCib] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [up, setUp] = useState({ categorie: "", titre: "", dateDocument: "", dateExpiration: "", visible: true });
  const [fichier, setFichier] = useState<File | null>(null);
  const [nf, setNf] = useState({ intitule: "", organisme: "", debut: "", fin: "", heures: "", cout: "", statut: "PLANIFIEE" });

  const charger = useCallback(async () => {
    const r = await appel<Dossier>(`/api/rh/dossier/${userId}`);
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setD(r.data); setComp(r.data.competences); setCib(r.data.cibles); setNotes(r.data.notes ?? "");
    setUp((u) => ({ ...u, categorie: u.categorie || r.data.referentiel.categoriesDocuments[0] || "Autre" }));
  }, [userId]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Dossier du collaborateur" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;

  const nom = `${d.user.firstName} ${d.user.lastName}`.trim() || d.user.email;
  const g = d.droits.gestion;
  const ok = (t: string) => setMsg({ t, type: "ok" });
  const ko = (t?: string) => setMsg({ t: t ?? "Action impossible.", type: "erreur" });
  const majDossier = async (corps: Record<string, unknown>, t: string) => { const r = await appel(`/api/rh/dossier/${userId}`, "PUT", corps); if (r.ok) { ok(t); void charger(); } else ko(r.data.error); };
  const deposer = async () => {
    if (!fichier) return;
    const f = new FormData();
    f.append("file", fichier); f.append("userId", userId); f.append("categorie", up.categorie); f.append("titre", up.titre);
    if (up.dateDocument) f.append("dateDocument", up.dateDocument);
    if (up.dateExpiration) f.append("dateExpiration", up.dateExpiration);
    f.append("visibleCollaborateur", String(up.visible));
    const r = await fetch("/api/rh/documents", { method: "POST", body: f });
    const x = await r.json().catch(() => ({}));
    if (r.ok) { ok("Document ajouté."); setFichier(null); setUp({ ...up, titre: "", dateDocument: "", dateExpiration: "" }); void charger(); } else ko(x.error);
  };
  const retirer = async (id: string) => { if (!(await confirmer("Retirer définitivement ce document du dossier ?"))) return; const r = await appel(`/api/rh/documents/${id}`, "DELETE"); if (r.ok) { ok("Document retiré."); void charger(); } else ko(r.data.error); };
  const ajouterFormation = async () => {
    const r = await appel("/api/rh/formations", "POST", { userIds: [userId], intitule: nf.intitule, organisme: nf.organisme || null, debut: nf.debut || null, fin: nf.fin || null, heures: Number(nf.heures) || 0, cout: Number(nf.cout) || 0, statut: g ? nf.statut : "DEMANDEE" });
    if (r.ok) { ok(g ? "Formation ajoutée." : "Demande de formation envoyée."); setNf({ intitule: "", organisme: "", debut: "", fin: "", heures: "", cout: "", statut: "PLANIFIEE" }); void charger(); } else ko(r.data.error);
  };
  const statutFormation = async (id: string, statut: string) => { const r = await appel(`/api/rh/formations/${id}`, "PATCH", { statut }); if (r.ok) void charger(); else ko(r.data.error); };
  const domaines = [...new Set(d.referentiel.competences.map((c) => c.domaine || "Autres"))];

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre={nom} sousTitre={[d.employe?.position, d.employe?.niveau, d.employe?.typeContrat, d.employe?.dateEmbauche ? `entré(e) le ${dateFr(d.employe.dateEmbauche)}` : null].filter(Boolean).join(" · ") || d.user.email} direction={d.droits.direction} />
      {msg && <Message texte={msg.t} type={msg.type} />}
      <div className="flex flex-wrap gap-2">{ONGLETS.map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={`rounded-full px-3 py-1 text-sm font-semibold ${onglet === k ? "bg-primary text-white" : "bg-muted"}`}>{l}</button>)}</div>

      {onglet === "synthese" && (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Congés</p>{d.conges.tauxManquant ? <p className="text-sm text-amber-700">Taux d&apos;acquisition à paramétrer</p> : <><p className="text-2xl font-bold">{d.conges.solde} j</p><p className="text-xs text-muted-foreground">acquis {d.conges.acquis} · pris {d.conges.pris} · en attente {d.conges.enAttente}</p></>}</div>
          <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Formation {d.annee}</p><p className="text-2xl font-bold">{d.bilanFormation.heures} h</p><p className="text-xs text-muted-foreground">{d.bilanFormation.objectif ? `objectif ${d.bilanFormation.objectif} h (${d.bilanFormation.atteinte} %)` : "pas d'objectif fixé"} · {d.bilanFormation.prevues} h prévues</p></div>
          <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Dernier entretien</p>{d.evaluations[0] ? <><p className="text-2xl font-bold">{d.evaluations[0].noteGlobale ?? "—"}</p><p className="text-xs text-muted-foreground">{d.evaluations[0].libelle} · {STATUT_E[d.evaluations[0].statut]}</p></> : <p className="text-sm">Aucun</p>}</div>
          {d.droits.direction && d.employe?.baseSalary != null && <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Salaire de base</p><p className="text-2xl font-bold tabular-nums">{fcfa(d.employe.baseSalary)}</p></div>}
          {(d.alertes.length > 0 || d.expirations.length > 0) && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 md:col-span-2"><p className="mb-1 text-xs font-bold text-amber-900">Points d&apos;attention</p>{d.alertes.map((a) => <p key={a.message} className="text-sm">{a.message}</p>)}{d.expirations.map((e) => <p key={e.titre} className="text-sm">{e.titre} : {e.jours < 0 ? `expiré depuis ${-e.jours} j` : `expire dans ${e.jours} j`}</p>)}</div>}
          {d.ecarts.length > 0 && <div className="rounded-2xl border border-border bg-card p-4 md:col-span-3"><p className="mb-1 text-xs font-bold text-muted-foreground">Compétences à développer</p><p className="text-sm">{d.ecarts.map((e) => `${e.libelle} (${d.referentiel.echelle[e.actuel]} → ${d.referentiel.echelle[e.cible]})`).join(" · ")}</p></div>}
          {g && <div className="space-y-2 rounded-2xl border border-border bg-card p-4 md:col-span-3"><p className="text-xs font-bold text-muted-foreground">Notes de suivi (visibles de la direction et de l&apos;encadrant)</p><textarea rows={4} className={champ} value={notes} onChange={(e) => setNotes(e.target.value)} /><button className={boutonSec} onClick={() => void majDossier({ notes }, "Notes enregistrées.")}>Enregistrer les notes</button></div>}
        </div>
      )}

      {onglet === "documents" && (
        <section className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-bold">Ajouter un document</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-xs font-semibold text-muted-foreground">Catégorie<select className={`${champ} mt-1`} value={up.categorie} onChange={(e) => setUp({ ...up, categorie: e.target.value })}>{d.referentiel.categoriesDocuments.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-xs font-semibold text-muted-foreground">Titre<input className={`${champ} mt-1`} value={up.titre} onChange={(e) => setUp({ ...up, titre: e.target.value })} placeholder="Par défaut : nom du fichier" /></label>
              <label className="text-xs font-semibold text-muted-foreground">Fichier (PDF, image, Word, Excel ; 10 Mo)<input type="file" className={`${champ} mt-1`} onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Date du document<input type="date" className={`${champ} mt-1`} value={up.dateDocument} onChange={(e) => setUp({ ...up, dateDocument: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Date d&apos;expiration (alerte)<input type="date" className={`${champ} mt-1`} value={up.dateExpiration} onChange={(e) => setUp({ ...up, dateExpiration: e.target.value })} /></label>
              {d.droits.direction && <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={up.visible} onChange={(e) => setUp({ ...up, visible: e.target.checked })} />Visible par le collaborateur</label>}
            </div>
            <button className={`${bouton} inline-flex items-center gap-2`} disabled={!fichier} onClick={() => void deposer()}><Upload className="h-4 w-4" />Déposer</button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">{!d.documents.length ? <p className="p-4 text-sm text-muted-foreground">Aucun document.</p> : <table className="w-full text-sm"><tbody>{d.documents.map((x) => (
            <tr key={x.id} className="border-t border-border">
              <td className="p-3"><a href={`/api/rh/documents/${x.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold hover:underline"><FileText className="h-4 w-4" />{x.titre}</a><span className="block text-xs text-muted-foreground">{x.nomFichier} · {Math.round(x.taille / 1024)} Ko{!x.visibleCollaborateur ? " · non visible du collaborateur" : ""}</span></td>
              <td className="p-3">{x.categorie}</td><td className="p-3">{dateFr(x.dateDocument)}</td><td className="p-3">{x.dateExpiration ? `expire le ${dateFr(x.dateExpiration)}` : ""}</td>
              <td className="p-3 text-right">{d.droits.direction && <button title="Retirer" onClick={() => void retirer(x.id)}><Trash2 className="h-4 w-4 text-red-700" /></button>}</td>
            </tr>
          ))}</tbody></table>}</div>
        </section>
      )}

      {onglet === "competences" && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <p className="text-xs text-muted-foreground">Échelle : {d.referentiel.echelle.map((e, i) => `${i} = ${e}`).join(" · ")}. Le niveau visé alimente les besoins de formation.</p>
          {domaines.map((dom) => (
            <div key={dom}><p className="mb-1 text-xs font-bold uppercase text-muted-foreground">{dom}</p>
              <table className="w-full text-sm"><tbody>{d.referentiel.competences.filter((c) => (c.domaine || "Autres") === dom).map((c) => (
                <tr key={c.code} className="border-t border-border">
                  <td className="w-1/2 py-2">{c.libelle}</td>
                  <td className="py-2">{g ? <select className={`${champ} w-40`} value={comp[c.code] ?? 0} onChange={(e) => setComp({ ...comp, [c.code]: Number(e.target.value) })}>{d.referentiel.echelle.map((l, i) => <option key={i} value={i}>{l}</option>)}</select> : d.referentiel.echelle[comp[c.code] ?? 0]}</td>
                  <td className="py-2">{g ? <select className={`${champ} w-40`} value={cib[c.code] ?? ""} onChange={(e) => { const n = { ...cib }; if (e.target.value === "") delete n[c.code]; else n[c.code] = Number(e.target.value); setCib(n); }}><option value="">Pas de cible</option>{d.referentiel.echelle.map((l, i) => <option key={i} value={i}>visé : {l}</option>)}</select> : cib[c.code] != null ? `visé : ${d.referentiel.echelle[cib[c.code]]}` : ""}</td>
                </tr>
              ))}</tbody></table>
            </div>
          ))}
          {g && <button className={bouton} onClick={() => void majDossier({ competences: comp, cibles: cib }, "Compétences enregistrées.")}>Enregistrer</button>}
        </section>
      )}

      {onglet === "formations" && (
        <section className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-bold">{g ? "Ajouter une formation" : "Demander une formation"}</h2>
            <div className="grid gap-3 md:grid-cols-4">
              <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Intitulé<input className={`${champ} mt-1`} value={nf.intitule} onChange={(e) => setNf({ ...nf, intitule: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Organisme<input className={`${champ} mt-1`} value={nf.organisme} onChange={(e) => setNf({ ...nf, organisme: e.target.value })} /></label>
              {g && <label className="text-xs font-semibold text-muted-foreground">Statut<select className={`${champ} mt-1`} value={nf.statut} onChange={(e) => setNf({ ...nf, statut: e.target.value })}>{Object.entries(STATUT_F).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
              <label className="text-xs font-semibold text-muted-foreground">Début<input type="date" className={`${champ} mt-1`} value={nf.debut} onChange={(e) => setNf({ ...nf, debut: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Fin<input type="date" className={`${champ} mt-1`} value={nf.fin} onChange={(e) => setNf({ ...nf, fin: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Heures<input type="number" className={`${champ} mt-1`} value={nf.heures} onChange={(e) => setNf({ ...nf, heures: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Coût<input type="number" className={`${champ} mt-1`} value={nf.cout} onChange={(e) => setNf({ ...nf, cout: e.target.value })} /></label>
            </div>
            <button className={bouton} disabled={!nf.intitule} onClick={() => void ajouterFormation()}>{g ? "Ajouter" : "Envoyer la demande"}</button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">{!d.formations.length ? <p className="p-4 text-sm text-muted-foreground">Aucune formation.</p> : <table className="w-full text-sm"><tbody>{d.formations.map((f) => (
            <tr key={f.id} className="border-t border-border">
              <td className="p-3 font-semibold">{f.intitule}<span className="block text-xs font-normal text-muted-foreground">{f.organisme}</span></td>
              <td className="p-3">{f.debut ? `${dateFr(f.debut)}${f.fin ? ` → ${dateFr(f.fin)}` : ""}` : "—"}</td><td className="p-3 text-right">{f.heures} h</td><td className="p-3 text-right tabular-nums">{fcfa(f.cout)}</td>
              <td className="p-3">{g ? <select className={`${champ} w-36`} value={f.statut} onChange={(e) => void statutFormation(f.id, e.target.value)}>{Object.entries(STATUT_F).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : <>{STATUT_F[f.statut]}{f.statut === "DEMANDEE" && <button className="ml-2 text-xs text-red-700" onClick={() => void statutFormation(f.id, "ANNULEE")}>Annuler</button>}</>}</td>
            </tr>
          ))}</tbody></table>}</div>
        </section>
      )}

      {onglet === "evaluations" && (
        <section className="overflow-x-auto rounded-2xl border border-border bg-card">
          {!d.evaluations.length ? <p className="p-4 text-sm text-muted-foreground">Aucun entretien. {g && <Link href="/rh/evaluations" className="text-primary">Ouvrir une campagne d&apos;entretiens</Link>}</p> : <table className="w-full text-sm"><tbody>{d.evaluations.map((e) => (
            <tr key={e.id} className="border-t border-border"><td className="p-3"><Link href={`/rh/evaluations/${e.id}`} className="font-semibold hover:underline">{e.libelle}</Link></td><td className="p-3">{dateFr(e.periodeDebut)} → {dateFr(e.periodeFin)}</td><td className="p-3">{e.dateEntretien ? `entretien le ${dateFr(e.dateEntretien)}` : ""}</td><td className="p-3 text-right font-semibold">{e.noteGlobale ?? "—"}</td><td className="p-3">{STATUT_E[e.statut]}</td></tr>
          ))}</tbody></table>}
        </section>
      )}

      {onglet === "parcours" && (
        <div className="grid gap-4 md:grid-cols-2">
          {(["ARRIVEE", "DEPART"] as const).map((etape) => (
            <section key={etape} className="space-y-2 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-bold">{etape === "ARRIVEE" ? "Arrivée" : "Départ"} <span className="text-sm font-normal text-muted-foreground">({d.avancement[etape].faits}/{d.avancement[etape].total})</span></h2>
              {(etape === "ARRIVEE" ? d.referentiel.checklistArrivee : d.referentiel.checklistDepart).map((i) => {
                const fait = d.parcours[etape]?.[i.id];
                return (
                  <button key={i.id} disabled={!g} onClick={() => void majDossier({ parcours: { etape, item: i.id, fait: !fait } }, "Parcours mis à jour.")} className="flex w-full items-start gap-2 text-left text-sm disabled:cursor-default">
                    {fait ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                    <span>{i.libelle}{fait && <span className="block text-xs text-muted-foreground">fait le {dateFr(fait.le)}</span>}</span>
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, UserCog } from "lucide-react";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, fcfa, isoJour, Message } from "@/components/rh/ui";

type Alerte = { niveau: "info" | "attention" | "urgent"; message: string };
type Employe = { id: string; firstName: string; lastName: string; position: string | null; baseSalary?: number; typeContrat: string | null; dateEmbauche: string | null; dateFinContrat: string | null; finPeriodeEssai: string | null; dateSortie: string | null; niveau: string | null; stagiaireExpertise: boolean; maitreStageId: string | null; soldeCongesInitial: number; isCadre: boolean; phone: string | null };
type Membre = { id: string; name: string; email: string; role: string; costRate?: number | null; associe: boolean; employe: Employe | null; conges: { acquis: number; pris: number; enAttente: number; solde: number; tauxManquant: boolean }; alertes: Alerte[] };
type Donnees = { direction: boolean; dossier: { id: string; companyName: string | null; country: string } | null; personnel: Membre[]; nonRattaches: { id: string; nom: string; position: string | null }[] };

const ROLES: Record<string, string> = { ADMIN: "Administrateur", EXPERT: "Expert", COLLABORATOR: "Collaborateur", ASSISTANT: "Assistant" };
const CONTRATS = ["CDI", "CDD", "STAGE", "APPRENTISSAGE", "PRESTATAIRE"];
const couleur = (n: Alerte["niveau"]) => (n === "urgent" ? "text-red-700" : n === "attention" ? "text-amber-700" : "text-muted-foreground");

export default function PersonnelCabinetPage() {
  const [d, setD] = useState<Donnees | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [edition, setEdition] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string | number | boolean>>({});
  const [lien, setLien] = useState("");
  const [attente, setAttente] = useState(0);

  const charger = useCallback(async () => {
    const r = await appel<Donnees>("/api/rh/personnel");
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setD(r.data);
    const c = await appel<{ demandes: { statut: string }[]; peutValider: boolean }>("/api/rh/conges");
    if (c.ok && c.data.peutValider) setAttente(c.data.demandes.filter((x) => x.statut === "DEMANDEE").length);
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const creerDossier = async () => {
    const r = await appel("/api/rh/dossier-interne", "POST");
    setMsg(r.ok ? { t: "Dossier interne créé : la paie et la comptabilité du cabinet s'y feront.", type: "ok" } : { t: r.data.error ?? "Création impossible.", type: "erreur" });
    void charger();
  };
  const ouvrir = (m: Membre) => {
    const e = m.employe;
    setEdition(m.id); setLien("");
    setF({ firstName: e?.firstName ?? m.name.split(" ")[0] ?? "", lastName: e?.lastName ?? m.name.split(" ").slice(1).join(" "), position: e?.position ?? "", baseSalary: e?.baseSalary ?? 0, typeContrat: e?.typeContrat ?? "", dateEmbauche: isoJour(e?.dateEmbauche), dateFinContrat: isoJour(e?.dateFinContrat), finPeriodeEssai: isoJour(e?.finPeriodeEssai), dateSortie: isoJour(e?.dateSortie), niveau: e?.niveau ?? "", stagiaireExpertise: e?.stagiaireExpertise ?? false, maitreStageId: e?.maitreStageId ?? "", soldeCongesInitial: e?.soldeCongesInitial ?? 0, isCadre: e?.isCadre ?? false, phone: e?.phone ?? "" });
  };
  const enregistrer = async (userId: string) => {
    const v = (k: string) => (f[k] === "" ? null : f[k]);
    const fiche = { firstName: String(f.firstName || "") || undefined, lastName: String(f.lastName || "") || undefined, position: v("position"), baseSalary: Number(f.baseSalary) || 0, typeContrat: v("typeContrat"), dateEmbauche: v("dateEmbauche"), dateFinContrat: v("dateFinContrat"), finPeriodeEssai: v("finPeriodeEssai"), dateSortie: v("dateSortie"), niveau: v("niveau"), stagiaireExpertise: !!f.stagiaireExpertise, maitreStageId: v("maitreStageId"), soldeCongesInitial: Number(f.soldeCongesInitial) || 0, isCadre: !!f.isCadre, phone: v("phone") };
    const r = await appel("/api/rh/personnel", "POST", { userId, employeeId: lien || undefined, fiche });
    if (!r.ok) { setMsg({ t: r.data.error ?? "Enregistrement impossible.", type: "erreur" }); return; }
    setMsg({ t: "Fiche enregistrée.", type: "ok" }); setEdition(null); void charger();
  };

  if (!d) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Personnel du cabinet" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;
  const urgentes = d.personnel.flatMap((m) => m.alertes.filter((a) => a.niveau !== "info").map((a) => ({ ...a, nom: m.name || m.email })));
  const actifs = d.personnel.filter((m) => !m.employe?.dateSortie || new Date(m.employe.dateSortie) > new Date());

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre="Personnel du cabinet" sousTitre="Contrats, congés, rémunérations et paie de l'équipe du cabinet lui-même." direction={d.direction} />
      {msg && <Message texte={msg.t} type={msg.type} />}

      {d.direction && !d.dossier && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-5">
          <div className="flex items-start gap-3"><Building2 className="mt-0.5 h-5 w-5 text-primary" /><div><p className="font-semibold">Créer le dossier interne du cabinet</p><p className="text-sm text-muted-foreground">Le cabinet devient un dossier employeur comme les autres : sa paie (Sénégal ou Côte d&apos;Ivoire, selon le pays du cabinet) et sa comptabilité utilisent les mêmes moteurs que pour les clients.</p></div></div>
          <button className={bouton} onClick={() => void creerDossier()}>Créer le dossier interne</button>
        </section>
      )}

      {d.direction && (
        <div className="grid gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Effectif actif</p><p className="text-2xl font-bold">{actifs.length}</p></div>
          <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Associés déclarés</p><p className="text-2xl font-bold">{d.personnel.filter((m) => m.associe).length}</p></div>
          <Link href="/rh/conges" className="rounded-2xl border border-border bg-card p-4 hover:bg-muted/40"><p className="text-xs text-muted-foreground">Congés à valider</p><p className="text-2xl font-bold">{attente}</p></Link>
          {d.dossier ? <Link href={`/payroll?clientId=${d.dossier.id}`} className="rounded-2xl border border-border bg-card p-4 hover:bg-muted/40"><p className="text-xs text-muted-foreground">Paie du cabinet</p><p className="text-sm font-bold text-primary">Ouvrir la paie du dossier interne →</p></Link> : <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Paie du cabinet</p><p className="text-sm">Dossier interne à créer</p></div>}
        </div>
      )}

      {urgentes.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-900"><AlertTriangle className="h-4 w-4" />Échéances de contrats</p>
          <ul className="space-y-1 text-sm">{urgentes.map((a, i) => <li key={i} className={couleur(a.niveau)}><b>{a.nom}</b> : {a.message}</li>)}</ul>
        </section>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Collaborateur</th><th className="p-3">Fonction</th><th className="p-3">Contrat</th><th className="p-3">Entrée</th>{d.direction && <th className="p-3 text-right">Salaire de base</th>}<th className="p-3 text-right">Congés (solde)</th><th className="p-3">Points d&apos;attention</th>{d.direction && <th className="p-3" />}</tr></thead>
        <tbody>{d.personnel.map((m) => (
          <Fragment key={m.id}>
            <tr className="border-t border-border align-top">
              <td className="p-3"><Link href={`/rh/dossier/${m.id}`} className="font-semibold hover:underline">{m.name || m.email}</Link><p className="text-xs text-muted-foreground">{ROLES[m.role] ?? m.role}{m.associe ? " · associé" : ""}{m.employe?.stagiaireExpertise ? " · stagiaire expertise" : ""}</p></td>
              <td className="p-3">{m.employe?.position || "—"}{m.employe?.niveau ? <span className="block text-xs text-muted-foreground">{m.employe.niveau}</span> : null}</td>
              <td className="p-3">{m.employe?.typeContrat ?? "—"}{m.employe?.dateFinContrat ? <span className="block text-xs text-muted-foreground">jusqu&apos;au {dateFr(m.employe.dateFinContrat)}</span> : null}</td>
              <td className="p-3">{dateFr(m.employe?.dateEmbauche)}</td>
              {d.direction && <td className="p-3 text-right tabular-nums">{fcfa(m.employe?.baseSalary)}</td>}
              <td className="p-3 text-right tabular-nums">{m.conges.tauxManquant ? <span className="text-xs text-amber-700">taux à paramétrer</span> : <>{m.conges.solde} j{m.conges.enAttente ? <span className="block text-xs text-muted-foreground">{m.conges.enAttente} j en attente</span> : null}</>}</td>
              <td className="p-3 text-xs">{m.alertes.map((a, i) => <p key={i} className={couleur(a.niveau)}>{a.message}</p>)}</td>
              {d.direction && <td className="p-3"><button className="inline-flex items-center gap-1 text-xs font-bold text-primary" onClick={() => (edition === m.id ? setEdition(null) : ouvrir(m))}><UserCog className="h-3.5 w-3.5" />Fiche</button></td>}
            </tr>
            {edition === m.id && (
              <tr className="border-t border-border bg-muted/30"><td colSpan={8} className="p-4">
                <div className="grid gap-3 md:grid-cols-4">
                  {!m.employe && d.nonRattaches.length > 0 && <label className="text-xs font-semibold text-muted-foreground md:col-span-4">Fiche salarié existante dans le dossier interne (sinon une nouvelle est créée)<select className={`${champ} mt-1`} value={lien} onChange={(e) => setLien(e.target.value)}><option value="">Créer une nouvelle fiche</option>{d.nonRattaches.map((n) => <option key={n.id} value={n.id}>{n.nom}{n.position ? ` (${n.position})` : ""}</option>)}</select></label>}
                  {([["firstName", "Prénom"], ["lastName", "Nom"], ["position", "Fonction"], ["niveau", "Niveau / grade"], ["phone", "Téléphone"]] as const).map(([k, l]) => <label key={k} className="text-xs font-semibold text-muted-foreground">{l}<input className={`${champ} mt-1`} value={String(f[k] ?? "")} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
                  <label className="text-xs font-semibold text-muted-foreground">Salaire de base mensuel<input type="number" className={`${champ} mt-1`} value={Number(f.baseSalary) || 0} onChange={(e) => setF({ ...f, baseSalary: e.target.value })} /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Contrat<select className={`${champ} mt-1`} value={String(f.typeContrat)} onChange={(e) => setF({ ...f, typeContrat: e.target.value })}><option value="">—</option>{CONTRATS.map((c) => <option key={c}>{c}</option>)}</select></label>
                  {([["dateEmbauche", "Date d'entrée"], ["finPeriodeEssai", "Fin de période d'essai"], ["dateFinContrat", "Fin de contrat (CDD, stage)"], ["dateSortie", "Date de sortie"]] as const).map(([k, l]) => <label key={k} className="text-xs font-semibold text-muted-foreground">{l}<input type="date" className={`${champ} mt-1`} value={String(f[k] ?? "")} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
                  <label className="text-xs font-semibold text-muted-foreground">Solde de congés à la reprise (jours)<input type="number" step="0.5" className={`${champ} mt-1`} value={Number(f.soldeCongesInitial) || 0} onChange={(e) => setF({ ...f, soldeCongesInitial: e.target.value })} /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Maître de stage<select className={`${champ} mt-1`} value={String(f.maitreStageId)} onChange={(e) => setF({ ...f, maitreStageId: e.target.value })}><option value="">—</option>{d.personnel.filter((x) => x.id !== m.id).map((x) => <option key={x.id} value={x.id}>{x.name || x.email}</option>)}</select></label>
                  <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.stagiaireExpertise} onChange={(e) => setF({ ...f, stagiaireExpertise: e.target.checked })} />Stagiaire expert-comptable</label>
                  <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.isCadre} onChange={(e) => setF({ ...f, isCadre: e.target.checked })} />Cadre</label>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">La situation de famille, les indemnités et le mode de règlement se complètent dans la fiche salarié de la paie du dossier interne.</p>
                <div className="mt-3 flex gap-2"><button className={bouton} onClick={() => void enregistrer(m.id)}>Enregistrer</button><button className={boutonSec} onClick={() => setEdition(null)}>Fermer</button></div>
              </td></tr>
            )}
          </Fragment>
        ))}</tbody>
      </table></div>
    </main>
  );
}

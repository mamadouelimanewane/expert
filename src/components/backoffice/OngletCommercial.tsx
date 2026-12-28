"use client";

import { useCallback, useEffect, useState } from "react";
import { appeler, dt, dth, xof } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Config = { email: boolean; ia: boolean; sequence: boolean };
type Compte = { id: string; nom: string; pays: string; creeLe: string; etape: string; mesures: { offre: string; essai: boolean; payant: boolean; utilisateurs: number; dossiers: number; ecritures: number; ecritures30: number; joursDepuisConnexion: number | null; joursAvantFinEssai: number | null; statut: string }; score: { score: number; niveau: string; manques: string[] } | null; risque: { niveau: string; raisons: string[] } | null; opportunite: string | null; desinscrit: boolean; parrain: string | null };
type Prospect = { id: string; cabinet: string; createdAt: string; emailConfirmeLe: string | null; relanceeLe: string | null; source: string | null; desinscritLe: string | null; statut: string | null };
type Cible = { cabinetId?: string; demandeId?: string; nom: string; objectif: "RELANCE_ESSAI" | "RETENTION" | "MONTEE_GAMME" | "PROSPECT" };
const SOUS = ["Pipeline", "Tableau de bord", "Campagnes", "Contenus", "Parrainage"] as const;
const OBJECTIFS = { RELANCE_ESSAI: "Relance d'essai", RETENTION: "Rétention", MONTEE_GAMME: "Montée en gamme", PROSPECT: "Relance prospect" };
const NIVEAU: Record<string, string> = { chaud: "text-emerald-700", tiede: "text-amber-700", froid: "text-red-700", eleve: "text-red-700", moyen: "text-amber-700", faible: "text-slate-500" };

export function OngletCommercial() {
  const [sous, setSous] = useState<(typeof SOUS)[number]>("Pipeline");
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-3 text-sm">
      <nav className="flex flex-wrap gap-1">{SOUS.map((s) => <button key={s} onClick={() => { setSous(s); setMsg(""); }} className={`rounded px-3 py-1 ${sous === s ? "bg-slate-900 text-white" : "border bg-white"}`}>{s}</button>)}</nav>
      {msg && <p className="rounded bg-slate-100 p-2">{msg}</p>}
      {sous === "Pipeline" && <Pipeline setMsg={setMsg} />}
      {sous === "Tableau de bord" && <Tableau />}
      {sous === "Campagnes" && <Campagnes setMsg={setMsg} />}
      {sous === "Contenus" && <Contenus setMsg={setMsg} />}
      {sous === "Parrainage" && <Parrainage setMsg={setMsg} />}
    </div>
  );
}

function Pipeline({ setMsg }: { setMsg: (m: string) => void }) {
  const [d, setD] = useState<{ config: Config; etapes: { id: string; libelle: string }[]; comptes: Compte[]; prospects: Prospect[] } | null>(null);
  const [cible, setCible] = useState<Cible | null>(null);
  const charger = useCallback(async () => { const r = await appeler<NonNullable<typeof d>>("/api/backoffice/commercial?vue=pipeline"); if (r.ok) setD(r.d); else setMsg(r.d.error ?? "Erreur."); }, [setMsg]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <LoadingState />;
  const prospectsActifs = d.prospects.filter((p) => !p.desinscritLe);
  const colonnes = d.etapes.map((e) => ({ ...e, comptes: d.comptes.filter((c) => c.etape === e.id) }));
  return (
    <div className="space-y-3">
      {!d.config.email && <p className="rounded bg-amber-50 p-2 text-amber-800">L&apos;envoi d&apos;e-mails n&apos;est pas configuré (SMTP) : les relances peuvent être rédigées mais pas envoyées.</p>}
      <div className="grid gap-2 lg:grid-cols-6">
        {colonnes.map((col) => <div key={col.id} className="rounded-xl border bg-slate-50 p-2">
          <div className="mb-2 flex justify-between font-semibold"><span>{col.libelle}</span><span>{col.id === "PROSPECT" ? prospectsActifs.length : col.comptes.length}</span></div>
          <div className="max-h-[32rem] space-y-1.5 overflow-auto">
            {col.id === "PROSPECT" && prospectsActifs.map((p) => <div key={p.id} className="rounded border bg-white p-2 text-xs">
              <div className="font-semibold">{p.cabinet}</div>
              <div className="text-slate-500">demande du {dt(p.createdAt)}{p.source ? ` · ${p.source}` : ""}</div>
              <div>{p.emailConfirmeLe ? "adresse confirmée" : "adresse non confirmée"}{p.relanceeLe ? ` · relancé le ${dt(p.relanceeLe)}` : ""}</div>
              {p.emailConfirmeLe && <button className="mt-1 underline" onClick={() => setCible({ demandeId: p.id, nom: p.cabinet, objectif: "PROSPECT" })}>Rédiger une relance</button>}
            </div>)}
            {col.comptes.map((c) => <div key={c.id} className="rounded border bg-white p-2 text-xs">
              <div className="font-semibold">{c.nom} <span className="font-normal text-slate-500">{c.pays}</span></div>
              <div className="text-slate-500">{c.mesures.offre.toLowerCase()} · {c.mesures.utilisateurs} u. · {c.mesures.dossiers} dossiers · {c.mesures.ecritures30} écr./30 j</div>
              <div className="text-slate-500">{c.mesures.joursDepuisConnexion === null ? "jamais connecté" : `connecté il y a ${c.mesures.joursDepuisConnexion} j`}{c.mesures.joursAvantFinEssai !== null ? ` · fin d'essai dans ${c.mesures.joursAvantFinEssai} j` : ""}</div>
              {c.score && <div className={NIVEAU[c.score.niveau]}>Engagement {c.score.score}/100 ({c.score.niveau === "tiede" ? "tiède" : c.score.niveau}){c.score.manques[0] ? ` : ${c.score.manques[0]}` : ""}</div>}
              {c.risque && c.risque.niveau !== "faible" && <div className={NIVEAU[c.risque.niveau]}>Risque {c.risque.niveau === "eleve" ? "élevé" : "moyen"} : {c.risque.raisons.join(", ")}</div>}
              {c.opportunite && <div className="text-blue-700">Opportunité : {c.opportunite}</div>}
              {c.parrain && <div className="text-slate-500">parrainé par {c.parrain}</div>}
              {c.desinscrit ? <div className="text-slate-400">désinscrit des messages</div> : c.etape !== "PERDU" && <button className="mt-1 underline" onClick={() => setCible({ cabinetId: c.id, nom: c.nom, objectif: c.opportunite ? "MONTEE_GAMME" : c.mesures.essai ? "RELANCE_ESSAI" : "RETENTION" })}>Rédiger un message</button>}
            </div>)}
          </div>
        </div>)}
      </div>
      {cible && <Redaction cible={cible} config={d.config} fermer={() => setCible(null)} setMsg={setMsg} apres={charger} />}
    </div>
  );
}

function Redaction({ cible, config, fermer, setMsg, apres }: { cible: Cible; config: Config; fermer: () => void; setMsg: (m: string) => void; apres: () => void }) {
  const [objectif, setObjectif] = useState(cible.objectif);
  const [consigne, setConsigne] = useState("");
  const [objet, setObjet] = useState("");
  const [texte, setTexte] = useState("");
  const [occupe, setOccupe] = useState(false);
  const c = { cabinetId: cible.cabinetId, demandeId: cible.demandeId };
  const rediger = async () => { setOccupe(true); const r = await appeler<{ objet: string; texte: string }>("/api/backoffice/commercial", { action: "rediger", cible: c, objectif, consigne: consigne || undefined }); setOccupe(false); if (r.ok) { setObjet(r.d.objet); setTexte(r.d.texte); } else setMsg(r.d.error ?? "Erreur."); };
  const envoyer = async () => { if (!(await confirmer(`Envoyer ce message à ${cible.nom} ?`))) return; setOccupe(true); const r = await appeler("/api/backoffice/commercial", { action: "envoyer", cible: c, objet, texte }); setOccupe(false); setMsg(r.d.message ?? r.d.error ?? ""); if (r.ok) { fermer(); apres(); } };
  return (
    <section className="space-y-2 rounded-xl border-2 border-slate-300 bg-white p-4">
      <div className="flex justify-between"><h3 className="font-semibold">Message pour {cible.nom}</h3><button className="underline" onClick={fermer}>Fermer</button></div>
      <p className="text-xs text-slate-600">L&apos;IA ne reçoit que des indicateurs d&apos;usage anonymisés ; le prénom et le nom du cabinet sont insérés à l&apos;envoi à la place de {"{{prenom}}"} et {"{{cabinet}}"}. Relisez et corrigez avant d&apos;envoyer : rien ne part sans votre clic. Un lien de désinscription est ajouté automatiquement.</p>
      <div className="flex flex-wrap gap-2">
        <select className="rounded border p-1" value={objectif} onChange={(e) => setObjectif(e.target.value as Cible["objectif"])}>{Object.entries(OBJECTIFS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="min-w-64 flex-1 rounded border p-1" placeholder="Consigne facultative (ex. proposer un appel de 15 minutes)" value={consigne} onChange={(e) => setConsigne(e.target.value)} />
        <button disabled={occupe || !config.ia} className="rounded border px-3 py-1 disabled:opacity-50" onClick={() => void rediger()}>{occupe ? "…" : "Rédiger avec l'IA"}</button>
      </div>
      <input className="w-full rounded border p-1.5" placeholder="Objet" value={objet} onChange={(e) => setObjet(e.target.value)} />
      <textarea className="h-48 w-full rounded border p-2" placeholder="Texte du message" value={texte} onChange={(e) => setTexte(e.target.value)} />
      <button disabled={occupe || !config.email || objet.length < 3 || texte.length < 20} className="rounded bg-slate-900 px-3 py-1.5 text-white disabled:opacity-50" onClick={() => void envoyer()}>Envoyer</button>
    </section>
  );
}

function Tableau() {
  type T = { mois: { mois: string; encaisse: number; nouveaux: number; convertis: number; perdus: number; demandes: number }[]; totaux: Record<string, number | null>; sources: { source: string; demandes: number; converties: number }[] };
  const [d, setD] = useState<T | null>(null);
  useEffect(() => { void appeler<T>("/api/backoffice/commercial?vue=tableau").then((r) => r.ok && setD(r.d)); }, []);
  if (!d) return <LoadingState />;
  const t = d.totaux;
  const max = Math.max(1, ...d.mois.map((m) => m.encaisse));
  const pct = (v: number | null) => (v === null ? "—" : `${v} %`);
  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-6">
        {[
          ["Demandes d'essai", t.demandes, `${t.demandesConfirmees} confirmées`],
          ["Demande → essai", pct(t.tauxDemandeVersEssai), t.delaiDemandeVersEssaiJours !== null ? `en ${t.delaiDemandeVersEssaiJours} j en moyenne` : ""],
          ["Cabinets", t.cabinets, `${t.payants} ont déjà payé`],
          ["Essai → payant", pct(t.tauxEssaiVersPayant), t.delaiEssaiVersPaiementJours !== null ? `en ${t.delaiEssaiVersPaiementJours} j en moyenne` : ""],
          ["Cabinets perdus", t.perdus, "clôturés ou suspendus"],
          ["Encaissé (12 mois)", xof(d.mois.reduce((s, m) => s + m.encaisse, 0)), "paiements confirmés"],
        ].map(([a, b, c]) => <div key={a as string} className="rounded-xl border bg-white p-3"><div className="text-xs text-slate-500">{a}</div><div className="text-xl font-bold">{b}</div><div className="text-xs text-slate-500">{c}</div></div>)}
      </div>
      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Mois par mois</h3>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Mois</th><th>Encaissé</th><th className="w-1/3" /><th>Demandes</th><th>Nouveaux cabinets</th><th>Premiers paiements</th><th>Perdus</th></tr></thead>
          <tbody>{d.mois.map((m) => <tr key={m.mois} className="border-t"><td className="py-1">{m.mois}</td><td>{xof(m.encaisse)}</td><td><div className="h-2 rounded bg-emerald-600" style={{ width: `${(m.encaisse / max) * 100}%` }} /></td><td>{m.demandes}</td><td>{m.nouveaux}</td><td>{m.convertis}</td><td>{m.perdus}</td></tr>)}</tbody></table>
      </section>
      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Origine des demandes</h3>
        <p className="mb-2 text-xs text-slate-600">Relevée depuis le paramètre utm_source des liens de campagne ou le site d&apos;où vient le visiteur. Les demandes antérieures apparaissent en « direct ».</p>
        <table className="w-full text-xs"><tbody>{d.sources.map((s) => <tr key={s.source} className="border-t"><td className="py-1">{s.source}</td><td>{s.demandes} demande(s)</td><td>{s.converties} essai(s) ouvert(s)</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}

function Campagnes({ setMsg }: { setMsg: (m: string) => void }) {
  type Camp = { id: string; titre: string; segment: string; pays: string | null; objet: string; texte: string; statut: string; envoyeeLe: string | null; envoyes: number; ignores: number; createdAt: string };
  type C = { config: Config; campagnes: Camp[]; envois: { id: string; type: string; destinataire: string; objet: string; envoyePar: string; createdAt: string }[]; segments: { id: string; libelle: string }[]; themes: string[]; sequence: { etape: number; jour: number; objet: string; texte: string }[] };
  const vide = { id: "", titre: "", segment: "TOUS", pays: "", objet: "", texte: "" };
  const [d, setD] = useState<C | null>(null);
  const [f, setF] = useState(vide);
  const [theme, setTheme] = useState("");
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(async () => { const r = await appeler<C>("/api/backoffice/commercial?vue=campagnes"); if (r.ok) setD(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { setOccupe(true); const r = await appeler<{ id?: string; nombre?: number; objet?: string; texte?: string; exemple?: string[]; plafond?: number }>("/api/backoffice/commercial", corps); setOccupe(false); if (r.d.message || r.d.error) setMsg(r.d.message ?? r.d.error ?? ""); void charger(); return r; };
  if (!d) return <LoadingState />;
  return (
    <div className="space-y-3">
      <section className="rounded border bg-white p-4 space-y-2">
        <div className="flex items-center justify-between"><h3 className="font-semibold">Séquence d&apos;accueil des nouveaux cabinets</h3>
          <label className="flex items-center gap-2"><input type="checkbox" checked={d.config.sequence} onChange={(e) => void agir({ action: "sequence", active: e.target.checked })} /> {d.config.sequence ? "active" : "inactive"}</label></div>
        <p className="text-xs text-slate-600">Messages envoyés automatiquement par la tâche quotidienne, une fois la séquence activée, aux administrateurs des cabinets créés depuis moins de 45 jours (désinscrits exclus).</p>
        <details className="text-xs"><summary className="cursor-pointer">Voir les {d.sequence.length} messages</summary>{d.sequence.map((e) => <div key={e.etape} className="mt-2 rounded bg-slate-50 p-2"><b>{e.jour > 0 ? `J+${e.jour}` : `${-e.jour} jours avant la fin de l'essai`} — {e.objet}</b><pre className="whitespace-pre-wrap font-sans">{e.texte}</pre></div>)}</details>
      </section>

      <section className="rounded border bg-white p-4 space-y-2">
        <h3 className="font-semibold">{f.id ? "Modifier la campagne" : "Nouvelle campagne"}</h3>
        <div className="flex flex-wrap gap-2">
          <select className="rounded border p-1" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="">Thème suggéré…</option>{d.themes.map((t) => <option key={t}>{t}</option>)}</select>
          <button disabled={occupe || !d.config.ia || theme.length < 5} className="rounded border px-3 py-1 disabled:opacity-50" onClick={async () => { const r = await agir({ action: "redigerCampagne", theme, segment: f.segment }); if (r.ok) setF((x) => ({ ...x, titre: x.titre || theme, objet: r.d.objet ?? "", texte: r.d.texte ?? "" })); }}>Rédiger avec l&apos;IA</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <input className="flex-1 rounded border p-1" placeholder="Titre interne" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
          <select className="rounded border p-1" value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value })}>{d.segments.map((s) => <option key={s.id} value={s.id}>{s.libelle}</option>)}</select>
          <select className="rounded border p-1" value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })}><option value="">Tous pays</option><option value="SN">Sénégal</option><option value="CI">Côte d&apos;Ivoire</option></select>
        </div>
        <input className="w-full rounded border p-1.5" placeholder="Objet (variables : {{prenom}}, {{cabinet}})" value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} />
        <textarea className="h-40 w-full rounded border p-2" placeholder="Texte" value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} />
        <div className="flex gap-2"><button disabled={occupe} className="rounded bg-slate-900 px-3 py-1.5 text-white" onClick={async () => { const r = await agir({ action: "campagne", id: f.id || undefined, titre: f.titre, segment: f.segment, pays: f.pays || undefined, objet: f.objet, texte: f.texte }); if (r.ok) setF(vide); }}>Enregistrer le brouillon</button>{f.id && <button className="underline" onClick={() => setF(vide)}>Annuler</button>}</div>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Campagnes</h3>
        <table className="w-full text-xs"><tbody>{d.campagnes.map((c) => <tr key={c.id} className="border-t"><td className="py-1"><b>{c.titre}</b><div className="text-slate-500">{c.objet}</div></td><td>{d.segments.find((s) => s.id === c.segment)?.libelle}{c.pays ? ` · ${c.pays}` : ""}</td><td>{c.statut === "ENVOYEE" ? `envoyée le ${dt(c.envoyeeLe)} : ${c.envoyes} message(s)${c.ignores ? `, ${c.ignores} non envoyé(s)` : ""}` : "brouillon"}</td>
          <td className="space-x-2 whitespace-nowrap">{c.statut === "BROUILLON" && <>
            <button className="underline" onClick={() => setF({ id: c.id, titre: c.titre, segment: c.segment, pays: c.pays ?? "", objet: c.objet, texte: c.texte })}>modifier</button>
            <button disabled={occupe || !d.config.email} className="underline disabled:opacity-50" onClick={async () => {
              const a = await agir({ action: "apercuCampagne", id: c.id });
              if (!a.ok || a.d.nombre === undefined) return;
              if (!a.d.nombre) { setMsg("Aucun destinataire dans ce segment."); return; }
              if ((await confirmer(`Envoyer « ${c.objet} » à ${a.d.nombre} destinataire(s)${a.d.nombre > (a.d.plafond ?? 300) ? ` (les ${a.d.plafond} premiers seulement)` : ""} ? Exemples : ${(a.d.exemple ?? []).join(", ")}`))) await agir({ action: "envoyerCampagne", id: c.id, confirmation: a.d.nombre });
            }}>aperçu et envoi</button></>}</td></tr>)}{!d.campagnes.length && <tr><td className="text-slate-500">Aucune campagne.</td></tr>}</tbody></table>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Derniers envois</h3>
        <ul className="max-h-64 overflow-auto text-xs">{d.envois.map((e) => <li key={e.id}>{dth(e.createdAt)} — {e.type.toLowerCase()} — {e.destinataire} — {e.objet} — par {e.envoyePar}</li>)}{!d.envois.length && <li className="text-slate-500">Aucun envoi.</li>}</ul>
      </section>
    </div>
  );
}

function Contenus({ setMsg }: { setMsg: (m: string) => void }) {
  type Ct = { id: string; format: string; sujet: string; pays: string | null; titre: string; texte: string; statut: string; createdAt: string };
  const [d, setD] = useState<{ config: Config; contenus: Ct[] } | null>(null);
  const [f, setF] = useState({ format: "LINKEDIN", sujet: "", pays: "" });
  const [edit, setEdit] = useState<Ct | null>(null);
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(async () => { const r = await appeler<NonNullable<typeof d>>("/api/backoffice/commercial?vue=contenus"); if (r.ok) setD(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { setOccupe(true); const r = await appeler<{ contenu?: Ct }>("/api/backoffice/commercial", corps); setOccupe(false); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); return r; };
  if (!d) return <LoadingState />;
  return (
    <div className="space-y-3">
      <section className="rounded border bg-white p-4 space-y-2">
        <h3 className="font-semibold">Rédiger un contenu</h3>
        <p className="text-xs text-slate-600">Brouillon rédigé par l&apos;IA, sans chiffres inventés ni concurrent cité ; les références légales sont signalées « à vérifier ». Rien n&apos;est publié : copiez le texte validé là où vous le publiez.</p>
        <div className="flex flex-wrap gap-2">
          <select className="rounded border p-1" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })}><option value="LINKEDIN">Publication LinkedIn</option><option value="ARTICLE">Article de blog</option><option value="FICHE">Fiche pratique</option><option value="EMAIL">Lettre d&apos;information</option></select>
          <select className="rounded border p-1" value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })}><option value="">Zone OHADA</option><option value="SN">Sénégal</option><option value="CI">Côte d&apos;Ivoire</option></select>
          <input className="min-w-72 flex-1 rounded border p-1" placeholder="Sujet (ex. bien préparer la clôture annuelle d'un dossier)" value={f.sujet} onChange={(e) => setF({ ...f, sujet: e.target.value })} />
          <button disabled={occupe || !d.config.ia || f.sujet.length < 5} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50" onClick={async () => { const r = await agir({ action: "genererContenu", format: f.format, sujet: f.sujet, pays: f.pays || undefined }); if (r.ok && r.d.contenu) setEdit(r.d.contenu); }}>{occupe ? "Rédaction…" : "Rédiger"}</button>
        </div>
      </section>
      {edit && <section className="rounded-xl border-2 border-slate-300 bg-white p-4 space-y-2">
        <input className="w-full rounded border p-1.5 font-semibold" value={edit.titre} onChange={(e) => setEdit({ ...edit, titre: e.target.value })} />
        <textarea className="h-80 w-full rounded border p-2" value={edit.texte} onChange={(e) => setEdit({ ...edit, texte: e.target.value })} />
        <div className="flex gap-2">
          <button className="rounded border px-3 py-1" onClick={() => void agir({ action: "modifierContenu", id: edit.id, titre: edit.titre, texte: edit.texte })}>Enregistrer</button>
          <button className="rounded bg-emerald-700 px-3 py-1 text-white" onClick={async () => { await agir({ action: "modifierContenu", id: edit.id, titre: edit.titre, texte: edit.texte, statut: "VALIDE" }); setEdit(null); }}>Valider après relecture</button>
          <button className="rounded border px-3 py-1" onClick={() => void navigator.clipboard.writeText(`${edit.titre}\n\n${edit.texte}`)}>Copier</button>
          <button className="underline" onClick={() => setEdit(null)}>Fermer</button>
        </div>
      </section>}
      <section className="rounded border bg-white p-4">
        <table className="w-full text-xs"><tbody>{d.contenus.map((c) => <tr key={c.id} className="border-t"><td className="py-1">{dt(c.createdAt)}</td><td>{c.format.toLowerCase()}</td><td><b>{c.titre}</b><div className="text-slate-500">{c.sujet}</div></td><td className={c.statut === "VALIDE" ? "text-emerald-700" : ""}>{c.statut === "VALIDE" ? "validé" : "brouillon"}</td><td className="space-x-2"><button className="underline" onClick={() => setEdit(c)}>ouvrir</button><button className="underline text-slate-500" onClick={() => void agir({ action: "modifierContenu", id: c.id, statut: "ARCHIVE" })}>archiver</button></td></tr>)}{!d.contenus.length && <tr><td className="text-slate-500">Aucun contenu.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}

function Parrainage({ setMsg }: { setMsg: (m: string) => void }) {
  type P = { id: string; parrain: string; filleul: string; statut: string; createdAt: string; acquisLe: string | null; recompenseLe: string | null; recompensePar: string | null; parrainPaye: boolean };
  const [d, setD] = useState<P[] | null>(null);
  const charger = useCallback(async () => { const r = await appeler<{ parrainages: P[] }>("/api/backoffice/commercial?vue=parrainages"); if (r.ok) setD(r.d.parrainages); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (id: string, decision: "ACCORDER" | "REFUSER") => { const r = await appeler("/api/backoffice/commercial", { action: "recompense", id, decision }); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); };
  if (!d) return <LoadingState />;
  return (
    <section className="rounded border bg-white p-4">
      <p className="mb-2 text-xs text-slate-600">Chaque administrateur trouve son lien de parrainage sur sa page Abonnement. Quand le cabinet parrainé paie son premier abonnement, le parrainage est « acquis » : accordez alors le mois offert (ajouté à l&apos;abonnement payé du parrain) ou refusez-le (abus, même cabinet…).</p>
      <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Date</th><th>Parrain</th><th>Filleul</th><th>Statut</th><th /></tr></thead>
        <tbody>{d.map((p) => <tr key={p.id} className="border-t"><td className="py-1">{dt(p.createdAt)}</td><td>{p.parrain}</td><td>{p.filleul}</td><td>{p.statut === "EN_ATTENTE" ? "en attente du premier paiement" : p.statut === "ACQUIS" ? `acquis le ${dt(p.acquisLe)}` : p.statut === "RECOMPENSE" ? `mois offert le ${dt(p.recompenseLe)} (${p.recompensePar})` : "refusé"}</td>
          <td className="space-x-2 whitespace-nowrap">{p.statut === "ACQUIS" && <><button disabled={!p.parrainPaye} title={p.parrainPaye ? "" : "Le parrain n'a pas d'abonnement payé en cours"} className="underline text-emerald-700 disabled:opacity-50" onClick={async () => { if ((await confirmer(`Ajouter un mois à l'abonnement de ${p.parrain} ?`))) void agir(p.id, "ACCORDER"); }}>accorder le mois offert</button><button className="underline text-red-700" onClick={() => void agir(p.id, "REFUSER")}>refuser</button></>}</td></tr>)}{!d.length && <tr><td className="text-slate-500">Aucun parrainage.</td></tr>}</tbody></table>
    </section>
  );
}

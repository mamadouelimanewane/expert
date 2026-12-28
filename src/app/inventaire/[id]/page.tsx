"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Camera, CloudOff, Cloud, Loader2, ScanLine, Save, X, AlertTriangle, CheckCircle2, Printer, Download, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { confirmer } from "@/components/ui/Confirmation";

type Ref = { code: string; libelle: string; site: string | null; categorie: string | null };
type Cpt = { id: string; clientRef: string; code: string; libelle: string | null; quantite: number; site: string | null; emplacement: string | null; etat: string; equipe: string; commentaire: string | null; photoDocumentId: string | null; compteur: string; compteLe: string };
type EnAttente = Omit<Cpt, "id" | "compteur"> & { enAttente: true };
type Ligne = { libelle: string; lignes: { compte: string; intitule: string; debit: number; credit: number }[] };
type Immo = { code: string; libelle: string; categorie: string; valeur: number; localisation: string | null };
type RapproImmo = { attendus: number; tauxCouverture: number | null; valeurManquante: number; valeurHorsService: number; trouves: { immo: Immo; comptage: Cpt; ecartLocalisation: boolean; vnc: number }[]; manquants: { immo: Immo; vnc: number; ecriture: Ligne }[]; nonInscrits: Cpt[]; horsService: { immo: Immo; comptage: Cpt; vnc: number }[]; doublons: { code: string; lieux: string[] }[] };
type RapproStock = { valeurTheorique: number; valeurComptee: number; ecartNet: number; manquantsValeur: number; excedentsValeur: number; aRecompter: number; nonComptes: number; horsListe: { code: string; libelle: string | null; quantite: number }[]; lignes: { code: string; libelle: string; quantite: number; coutUnitaire: number; compte: number; compteParEquipe: Record<string, number>; ecart: number; valeurEcart: number; nonCompte: boolean; recomptage: boolean }[] };
type Donnees = { campagne: { id: string; titre: string; client: string; type: "IMMOBILISATIONS" | "STOCKS"; dateInventaire: string; sites: string[]; statut: string; doubleComptage: boolean; appliqueeLe: string | null }; comptages: Cpt[]; referentiel: Ref[]; rapprochement: RapproImmo | RapproStock };

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const ETATS: Record<string, string> = { BON: "Bon état", USAGE: "Usagé", HORS_SERVICE: "Hors service", A_REBUTER: "À mettre au rebut" };
const ref = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

function lireFile(id: string): EnAttente[] { try { return JSON.parse(localStorage.getItem(`inventaire-file-${id}`) ?? "[]"); } catch { return []; } }
function ecrireFile(id: string, file: EnAttente[]) { try { localStorage.setItem(`inventaire-file-${id}`, JSON.stringify(file)); } catch { /* stockage plein ou indisponible */ } }

export default function CampagnePage() {
  const id = String(useParams()?.id ?? "");
  const [d, setD] = useState<Donnees | null>(null);
  const [onglet, setOnglet] = useState<"comptage" | "avancement" | "rapprochement">("comptage");
  const [file, setFile] = useState<EnAttente[]>([]);
  const [enLigne, setEnLigne] = useState(true);
  const [synchro, setSynchro] = useState(false);

  const charger = useCallback(() => { fetch(`/api/inventaire/${id}`).then((r) => (r.ok ? r.json() : null)).then((j) => j && setD(j)).catch(() => {}); }, [id]);

  const synchroniser = useCallback(async () => {
    const enCours = lireFile(id);
    if (!enCours.length || !navigator.onLine) return;
    setSynchro(true);
    try {
      const r = await fetch(`/api/inventaire/${id}/comptages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comptages: enCours.slice(0, 500) }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); if (r.status === 409) toast.error(j.error); return; }
      const j = await r.json();
      const recus = new Set<string>(j.refs);
      const reste = lireFile(id).filter((x) => !recus.has(x.clientRef));
      ecrireFile(id, reste); setFile(reste); charger();
    } catch { /* réseau coupé : on réessaiera */ } finally { setSynchro(false); }
  }, [id, charger]);

  useEffect(() => {
    if (!id) return;
    charger(); setFile(lireFile(id)); setEnLigne(navigator.onLine);
    const on = () => { setEnLigne(true); synchroniser(); };
    const off = () => setEnLigne(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    const t = setInterval(synchroniser, 20_000);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(t); };
  }, [id, charger, synchroniser]);

  const ajouter = (c: EnAttente) => { const f = [c, ...lireFile(id)]; ecrireFile(id, f); setFile(f); if (navigator.onLine) synchroniser(); };

  if (!d) return <Loader2 className="h-5 w-5 animate-spin" />;
  const c = d.campagne;
  const cloturee = c.statut === "CLOTUREE";
  const changerStatut = async (statut: string) => {
    const r = await fetch(`/api/inventaire/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ statut }) });
    if (r.ok) charger(); else toast.error("Modification impossible");
  };

  return (
    <div className="space-y-4">
      <Link href="/inventaire" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" />Inventaires</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="page-title">{c.titre}</h2>
          <p className="page-subtitle">{c.client} · {c.type === "STOCKS" ? "Stocks" : "Immobilisations"} · {new Date(c.dateInventaire).toLocaleDateString("fr-FR")}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold", enLigne ? "bg-emerald-100 text-[#065F46]" : "bg-amber-100 text-[#92400E]")}>
            {enLigne ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}{enLigne ? "En ligne" : "Hors ligne"}{file.length ? ` · ${file.length} à envoyer` : ""}{synchro ? "…" : ""}
          </span>
          <select value={c.statut} onChange={(e) => changerStatut(e.target.value)} disabled={cloturee} className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-semibold">
            <option value="PREPARATION">Préparation</option><option value="COMPTAGE">Comptage</option><option value="RAPPROCHEMENT">Rapprochement</option><option value="CLOTUREE">Clôturée</option>
          </select>
        </div>
      </div>
      <div className="flex gap-1 border-b border-border">
        {([["comptage", "Comptage"], ["avancement", "Avancement"], ["rapprochement", "Rapprochement et écarts"]] as const).map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={cn("px-3 py-2 text-sm font-semibold border-b-2", onglet === k ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{l}</button>)}
      </div>
      {onglet === "comptage" && <Comptage d={d} file={file} ajouter={ajouter} recharger={charger} cloturee={cloturee} />}
      {onglet === "avancement" && <Avancement d={d} />}
      {onglet === "rapprochement" && (c.type === "STOCKS" ? <RapprochementStocks r={d.rapprochement as RapproStock} titre={c.titre} /> : <RapprochementImmos d={d} recharger={charger} />)}
    </div>
  );
}

function Comptage({ d, file, ajouter, recharger, cloturee }: { d: Donnees; file: EnAttente[]; ajouter: (c: EnAttente) => void; recharger: () => void; cloturee: boolean }) {
  const c = d.campagne;
  const [code, setCode] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [etat, setEtat] = useState("BON");
  const [site, setSite] = useState(c.sites[0] ?? "");
  const [emplacement, setEmplacement] = useState("");
  const [equipe, setEquipe] = useState("A");
  const [commentaire, setCommentaire] = useState("");
  const [libelleLibre, setLibelleLibre] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const [scan, setScan] = useState(false);
  const champCode = useRef<HTMLInputElement>(null);
  const parCode = useMemo(() => new Map(d.referentiel.map((r) => [r.code.trim().toUpperCase().replace(/\s+/g, ""), r])), [d.referentiel]);
  const trouve = parCode.get(code.trim().toUpperCase().replace(/\s+/g, ""));
  const dejaCompte = d.comptages.some((x) => x.code.trim().toUpperCase() === code.trim().toUpperCase()) || file.some((x) => x.code.trim().toUpperCase() === code.trim().toUpperCase());
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base text-foreground";

  const enregistrer = () => {
    const q = Number(quantite.replace(",", "."));
    if (!code.trim() || !Number.isFinite(q) || q < 0) { toast.error("Code et quantité obligatoires."); return; }
    ajouter({ enAttente: true, clientRef: ref(), code: code.trim(), libelle: trouve?.libelle ?? (libelleLibre.trim() || null), quantite: q, site: site || null, emplacement: emplacement.trim() || null, etat, equipe, commentaire: commentaire.trim() || null, photoDocumentId: photo, compteLe: new Date().toISOString() });
    setCode(""); setCommentaire(""); setLibelleLibre(""); setPhoto(null); setQuantite(c.type === "STOCKS" ? "" : "1"); setEtat("BON");
    champCode.current?.focus();
  };

  const prendrePhoto = async (f: File | undefined) => {
    if (!f) return;
    if (!navigator.onLine) { toast.error("Photo impossible hors ligne : notez l'état dans le commentaire."); return; }
    setEnvoiPhoto(true);
    try {
      const fd = new FormData(); fd.append("file", f); fd.append("code", code || "bien");
      const r = await fetch(`/api/inventaire/${c.id}/photo`, { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok) { setPhoto(j.documentId); toast.success("Photo jointe"); } else toast.error(j.error || "Photo refusée");
    } finally { setEnvoiPhoto(false); }
  };

  const supprimer = async (cpt: Cpt) => {
    if (!(await confirmer(`Supprimer le comptage de ${cpt.code} ?`))) return;
    const r = await fetch(`/api/inventaire/${c.id}/comptages?comptage=${cpt.id}`, { method: "DELETE" });
    if (r.ok) recharger(); else toast.error("Suppression impossible");
  };

  const recents: (Cpt | EnAttente)[] = [...file, ...d.comptages].slice(0, 40);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="apix-card p-4 space-y-3">
        {cloturee ? <p className="text-sm text-muted-foreground">Campagne clôturée : le comptage est terminé.</p> : (
          <>
            <div className="flex gap-2">
              <input ref={champCode} list="referentiel" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && enregistrer()} placeholder="Code ou étiquette du bien" className={champ} autoFocus />
              <button onClick={() => setScan(true)} className="rounded-lg border border-border px-3" title="Scanner un code-barres ou un QR"><ScanLine className="h-5 w-5" /></button>
            </div>
            <datalist id="referentiel">{d.referentiel.slice(0, 3000).map((r) => <option key={r.code} value={r.code}>{r.libelle}</option>)}</datalist>
            {code.trim() && (trouve ? (
              <p className="flex items-center gap-1.5 text-sm text-[#047857]"><CheckCircle2 className="h-4 w-4" />{trouve.libelle}{trouve.site ? ` — attendu à : ${trouve.site}` : ""}{dejaCompte ? " · déjà compté" : ""}</p>
            ) : (
              <>
                <p className="flex items-center gap-1.5 text-sm text-[#B45309]"><AlertTriangle className="h-4 w-4" />Absent du {c.type === "STOCKS" ? "référentiel des stocks" : "fichier des immobilisations"} : décrivez-le.</p>
                <input className={champ} placeholder="Désignation du bien ou de l'article" value={libelleLibre} onChange={(e) => setLibelleLibre(e.target.value)} />
              </>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-muted-foreground">Quantité<input className={champ} inputMode="decimal" value={quantite} onChange={(e) => setQuantite(e.target.value)} /></label>
              <label className="text-xs text-muted-foreground">État<select className={champ} value={etat} onChange={(e) => setEtat(e.target.value)}>{Object.entries(ETATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="text-xs text-muted-foreground">Site{c.sites.length ? <select className={champ} value={site} onChange={(e) => setSite(e.target.value)}>{c.sites.map((s) => <option key={s}>{s}</option>)}</select> : <input className={champ} value={site} onChange={(e) => setSite(e.target.value)} />}</label>
              <label className="text-xs text-muted-foreground">Emplacement<input className={champ} placeholder="Bureau 12, rayon B…" value={emplacement} onChange={(e) => setEmplacement(e.target.value)} /></label>
              {c.doubleComptage && <label className="col-span-2 text-xs text-muted-foreground">Équipe<div className="mt-1 flex gap-2">{["A", "B"].map((e) => <button key={e} onClick={() => setEquipe(e)} className={cn("flex-1 rounded-lg border py-2 text-sm font-bold", equipe === e ? "border-primary bg-primary/10 text-primary" : "border-border")}>Équipe {e}</button>)}</div></label>}
            </div>
            <input className={champ} placeholder="Commentaire (facultatif)" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
            <div className="flex gap-2">
              <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold", photo ? "border-[#047857] text-[#047857]" : "border-border")}>
                {envoiPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}{photo ? "Photo jointe" : "Photo"}
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => prendrePhoto(e.target.files?.[0])} />
              </label>
              <button onClick={enregistrer} className="apix-btn-primary flex-1 inline-flex items-center justify-center gap-2 py-2.5 text-base"><Save className="h-5 w-5" />Enregistrer</button>
            </div>
            <p className="text-[11px] text-muted-foreground">Sans réseau, les comptages restent sur ce téléphone et partent automatiquement au retour du réseau. Ouvrez cette page avant d&apos;entrer dans la zone sans réseau et ne la fermez pas.</p>
          </>
        )}
      </div>
      <div className="apix-card p-4">
        <h3 className="text-sm font-bold">Derniers comptages</h3>
        <ul className="mt-2 divide-y divide-border">
          {recents.length === 0 && <li className="py-3 text-sm text-muted-foreground">Aucun comptage.</li>}
          {recents.map((x) => (
            <li key={x.clientRef} className="flex items-center gap-2 py-2 text-sm">
              {"enAttente" in x ? <CloudOff className="h-4 w-4 shrink-0 text-[#B45309]" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />}
              <span className="min-w-0 flex-1 truncate"><b className="font-mono">{x.code}</b> {x.libelle ?? ""} <span className="text-muted-foreground">· {x.quantite} · {ETATS[x.etat]}{x.site ? ` · ${x.site}` : ""}{c.doubleComptage ? ` · éq. ${x.equipe}` : ""}</span></span>
              {!("enAttente" in x) && !cloturee && <button onClick={() => supprimer(x)} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button>}
            </li>
          ))}
        </ul>
      </div>
      {scan && <Scanner fermer={() => setScan(false)} lu={(v) => { setCode(v); setScan(false); }} />}
    </div>
  );
}

function Scanner({ fermer, lu }: { fermer: () => void; lu: (v: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    let flux: MediaStream | null = null; let arret = false; let minuteur: ReturnType<typeof setTimeout> | null = null;
    type Detecteur = { detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detecteur }).BarcodeDetector;
    if (!Ctor) { setTimeout(() => setErreur("Ce navigateur ne sait pas lire les codes-barres (utilisez Chrome sur Android) : saisissez le code à la main."), 0); return; }
    const det = new Ctor({ formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "data_matrix"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then((s) => {
      flux = s;
      if (!video.current) return;
      video.current.srcObject = s; video.current.play().catch(() => {});
      const boucle = async () => {
        if (arret || !video.current) return;
        try { const r = await det.detect(video.current); if (r[0]?.rawValue) { lu(r[0].rawValue); return; } } catch { /* image pas encore prête */ }
        minuteur = setTimeout(boucle, 250);
      };
      boucle();
    }).catch(() => setErreur("Caméra inaccessible : autorisez l'accès à la caméra, ou saisissez le code."));
    return () => { arret = true; if (minuteur) clearTimeout(minuteur); flux?.getTracks().forEach((t) => t.stop()); };
  }, [lu]);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#000000]">
      <div className="flex items-center justify-between p-3"><span className="text-sm font-semibold text-[#FFFFFF]">Visez le code-barres ou le QR</span><button onClick={fermer} className="text-[#FFFFFF]"><X className="h-6 w-6" /></button></div>
      {erreur ? <p className="m-4 rounded-lg bg-[#FFFFFF] p-4 text-sm text-[#0F172A]">{erreur}</p> : <video ref={video} playsInline muted className="h-full w-full object-cover" />}
    </div>
  );
}

function Avancement({ d }: { d: Donnees }) {
  const codesComptes = new Set(d.comptages.map((x) => x.code.trim().toUpperCase().replace(/\s+/g, "")));
  const restants = d.referentiel.filter((r) => !codesComptes.has(r.code.trim().toUpperCase().replace(/\s+/g, "")));
  const parSite = new Map<string, number>(); const parCompteur = new Map<string, number>();
  for (const x of d.comptages) { parSite.set(x.site ?? "Sans site", (parSite.get(x.site ?? "Sans site") ?? 0) + 1); parCompteur.set(x.compteur, (parCompteur.get(x.compteur) ?? 0) + 1); }
  const pct = d.referentiel.length ? Math.round(((d.referentiel.length - restants.length) / d.referentiel.length) * 100) : null;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="apix-card p-5">
        <div className="text-[11px] font-bold uppercase text-muted-foreground">Avancement</div>
        <div className="mt-1 text-3xl font-bold">{pct === null ? "—" : `${pct} %`}</div>
        <div className="text-sm text-muted-foreground">{d.referentiel.length - restants.length} sur {d.referentiel.length} référence(s) comptée(s) · {d.comptages.length} comptage(s)</div>
        <div className="mt-4 space-y-1 text-sm">{[...parSite].map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><b>{v}</b></div>)}</div>
        <div className="mt-4 border-t border-border pt-3 space-y-1 text-sm">{[...parCompteur].map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><b>{v}</b></div>)}</div>
      </div>
      <div className="apix-card p-5 lg:col-span-2">
        <h3 className="text-sm font-bold">Restant à compter ({restants.length})</h3>
        <ul className="mt-2 max-h-[420px] divide-y divide-border overflow-y-auto text-sm">
          {restants.slice(0, 500).map((r) => <li key={r.code} className="flex justify-between gap-2 py-1.5"><span><b className="font-mono">{r.code}</b> {r.libelle}</span><span className="text-xs text-muted-foreground">{r.site ?? ""}</span></li>)}
          {restants.length === 0 && <li className="py-3 text-[#047857]">Tout le référentiel a été compté.</li>}
        </ul>
      </div>
    </div>
  );
}

function telechargerCsv(nom: string, lignes: (string | number)[][]) {
  const csv = lignes.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function RapprochementImmos({ d, recharger }: { d: Donnees; recharger: () => void }) {
  const r = d.rapprochement as RapproImmo;
  const [application, setApplication] = useState(false);
  const appliquer = async () => {
    if (!(await confirmer(`Mettre à jour le fichier des immobilisations de ${d.campagne.client} : ${r.trouves.length} bien(s) marqué(s) trouvé(s) avec leur localisation constatée, ${r.manquants.length} marqué(s) manquant(s) ? La campagne sera clôturée.`))) return;
    setApplication(true);
    try {
      const res = await fetch(`/api/inventaire/${d.campagne.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "appliquer" }) });
      const j = await res.json();
      if (!res.ok) toast.error(j.error || "Application impossible"); else { toast.success("Fichier des immobilisations mis à jour"); recharger(); }
    } finally { setApplication(false); }
  };
  const exporter = () => telechargerCsv(`ecarts-inventaire-${d.campagne.id}.csv`, [
    ["Catégorie", "Code", "Désignation", "Valeur brute", "VNC", "Constat"],
    ...r.manquants.map((m) => ["Manquant", m.immo.code, m.immo.libelle, m.immo.valeur, m.vnc, "Introuvable"]),
    ...r.nonInscrits.map((n) => ["Non inscrit", n.code, n.libelle ?? "", "", "", `${n.site ?? ""} ${n.emplacement ?? ""}`]),
    ...r.horsService.map((h) => ["Hors service", h.immo.code, h.immo.libelle, h.immo.valeur, h.vnc, ETATS[h.comptage.etat]]),
    ...r.trouves.filter((t) => t.ecartLocalisation).map((t) => ["Localisation", t.immo.code, t.immo.libelle, t.immo.valeur, t.vnc, `Attendu ${t.immo.localisation} — vu ${[t.comptage.site, t.comptage.emplacement].filter(Boolean).join(" / ")}`]),
  ]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[["Couverture", r.tauxCouverture === null ? "—" : `${r.tauxCouverture} %`], ["Trouvés", `${r.trouves.length} / ${r.attendus}`], ["Manquants (VNC)", `${r.manquants.length} · ${fcfa(r.valeurManquante)}`], ["Non inscrits", String(r.nonInscrits.length)], ["Hors service (VNC)", `${r.horsService.length} · ${fcfa(r.valeurHorsService)}`]].map(([k, v]) => (
          <div key={k} className="apix-card p-3"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className="mt-1 font-bold">{v}</div></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={exporter} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Download className="h-4 w-4" />Écarts (CSV)</button>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Printer className="h-4 w-4" />Procès-verbal</button>
        {!d.campagne.appliqueeLe ? <button disabled={application} onClick={appliquer} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{application && <Loader2 className="h-4 w-4 animate-spin" />}Appliquer au fichier des immobilisations</button>
          : <span className="text-sm text-[#047857]">Appliqué au fichier le {new Date(d.campagne.appliqueeLe).toLocaleDateString("fr-FR")}</span>}
      </div>
      {r.manquants.length > 0 && (
        <div className="apix-card p-4">
          <h3 className="font-bold">Biens introuvables — sorties à constater</h3>
          <p className="text-xs text-muted-foreground">Écritures proposées (amortissement linéaire au jour de l&apos;inventaire ; comptes déduits de la catégorie, à confirmer).</p>
          <div className="mt-3 space-y-3">
            {r.manquants.map((m) => (
              <div key={m.immo.code} className="rounded-lg border border-border p-3 text-sm">
                <div className="font-semibold">{m.immo.code} — {m.immo.libelle} <span className="font-normal text-muted-foreground">· brut {fcfa(m.immo.valeur)} · VNC {fcfa(m.vnc)}</span></div>
                <table className="mt-2 w-full text-xs"><tbody>{m.ecriture.lignes.map((l, i) => <tr key={i} className="border-t border-border"><td className="py-1 font-mono">{l.compte}</td><td>{l.intitule}</td><td className="text-right tabular-nums">{l.debit ? fcfa(l.debit) : ""}</td><td className="text-right tabular-nums">{l.credit ? fcfa(l.credit) : ""}</td></tr>)}</tbody></table>
              </div>
            ))}
          </div>
        </div>
      )}
      {r.nonInscrits.length > 0 && <Liste titre="Trouvés sur place mais absents du fichier — à immobiliser après recherche de la facture" items={r.nonInscrits.map((n) => `${n.code} — ${n.libelle ?? "sans désignation"} (${[n.site, n.emplacement].filter(Boolean).join(" / ")})`)} />}
      {r.horsService.length > 0 && <Liste titre="Biens hors service ou à rebuter — dépréciation ou mise au rebut à examiner" items={r.horsService.map((h) => `${h.immo.code} — ${h.immo.libelle} · VNC ${fcfa(h.vnc)} · ${ETATS[h.comptage.etat]}`)} />}
      {r.trouves.some((t) => t.ecartLocalisation) && <Liste titre="Écarts de localisation" items={r.trouves.filter((t) => t.ecartLocalisation).map((t) => `${t.immo.code} — attendu « ${t.immo.localisation} », vu « ${[t.comptage.site, t.comptage.emplacement].filter(Boolean).join(" / ")} »`)} />}
      {r.doublons.length > 0 && <Liste titre="Codes vus à plusieurs endroits — étiquettes en double ?" items={r.doublons.map((x) => `${x.code} : ${x.lieux.join(" ; ")}`)} />}
    </div>
  );
}

function Liste({ titre, items }: { titre: string; items: string[] }) {
  return <div className="apix-card p-4"><h3 className="font-bold">{titre}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;
}

function RapprochementStocks({ r, titre }: { r: RapproStock; titre: string }) {
  const [filtre, setFiltre] = useState<"ecarts" | "recompter" | "tout">("ecarts");
  const lignes = r.lignes.filter((l) => filtre === "tout" || (filtre === "recompter" ? l.recomptage || l.nonCompte : l.ecart !== 0 || l.nonCompte)).sort((a, b) => Math.abs(b.valeurEcart) - Math.abs(a.valeurEcart));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[["Valeur théorique", fcfa(r.valeurTheorique)], ["Valeur comptée", fcfa(r.valeurComptee)], ["Écart net", fcfa(r.ecartNet)], ["Manquants", fcfa(r.manquantsValeur)], ["À recompter", String(r.aRecompter + r.nonComptes)]].map(([k, v]) => (
          <div key={k} className="apix-card p-3"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className={cn("mt-1 font-bold", k === "Écart net" && r.ecartNet < 0 && "text-[#B91C1C]")}>{v}</div></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {([["ecarts", "Écarts"], ["recompter", "À recompter"], ["tout", "Tout"]] as const).map(([k, l]) => <button key={k} onClick={() => setFiltre(k)} className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", filtre === k ? "bg-primary text-[#FFFFFF]" : "border border-border")}>{l}</button>)}
        <button onClick={() => telechargerCsv(`ecarts-stocks.csv`, [["Code", "Désignation", "Théorique", "Compté", "Écart", "Coût unitaire", "Valeur écart", "À recompter"], ...r.lignes.map((l) => [l.code, l.libelle, l.quantite, l.compte, l.ecart, l.coutUnitaire, l.valeurEcart, l.recomptage || l.nonCompte ? "oui" : ""])])} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"><Download className="h-3.5 w-3.5" />CSV</button>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"><Printer className="h-3.5 w-3.5" />Procès-verbal</button>
      </div>
      <div className="apix-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th className="p-2">Article</th><th className="text-right">Théorique</th><th className="text-right">Compté</th><th className="text-right">Écart</th><th className="text-right p-2">Valeur</th></tr></thead>
          <tbody>
            {lignes.slice(0, 1000).map((l) => (
              <tr key={l.code} className="border-t border-border">
                <td className="p-2"><b className="font-mono">{l.code}</b> {l.libelle}{l.recomptage && <span className="ml-2 rounded bg-amber-100 px-1.5 text-[10px] font-bold text-[#92400E]">Recompter{Object.keys(l.compteParEquipe).length > 1 ? ` (A ${l.compteParEquipe.A ?? 0} / B ${l.compteParEquipe.B ?? 0})` : ""}</span>}{l.nonCompte && <span className="ml-2 rounded bg-rose-100 px-1.5 text-[10px] font-bold text-[#9F1239]">Non compté</span>}</td>
                <td className="text-right tabular-nums">{l.quantite}</td><td className="text-right tabular-nums">{l.compte}</td>
                <td className={cn("text-right tabular-nums", l.ecart < 0 ? "text-[#B91C1C]" : l.ecart > 0 ? "text-[#047857]" : "")}>{l.ecart > 0 ? "+" : ""}{l.ecart}</td>
                <td className="p-2 text-right tabular-nums">{fcfa(l.valeurEcart)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.horsListe.length > 0 && <Liste titre={`Articles comptés hors de la liste théorique (${titre})`} items={r.horsListe.map((h) => `${h.code} — ${h.libelle ?? "sans désignation"} : ${h.quantite}`)} />}
    </div>
  );
}

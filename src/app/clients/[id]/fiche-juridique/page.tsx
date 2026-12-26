"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, Plus, Save, Trash2 } from "lucide-react";
import { IMPOTS_CESSATION_CI, MOTIFS_CESSATION, NATURES_ETABLISSEMENT, OBLIGATIONS_CI, OBLIGATIONS_GENERIQUES, REGIMES_PARTICULIERS, repartitionCapital, type FicheJuridique } from "@/lib/clients/fiche-juridique";

type ClientFiche = { id: string; companyName: string | null; firstName: string | null; lastName: string | null; country: string; formeJuridique: string | null; rccm: string | null; ninea: string | null; ifu: string | null; nif: string | null; address: string | null };

const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const Section = ({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) => (
  <section className="rounded-2xl border border-border bg-card p-5 space-y-3">
    <div><h2 className="font-bold">{titre}</h2>{aide && <p className="text-xs text-muted-foreground">{aide}</p>}</div>
    {children}
  </section>
);

export default function FicheJuridiquePage() {
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<ClientFiche | null>(null);
  const [f, setF] = useState<FicheJuridique | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    fetch(`/api/clients/${id}/fiche-juridique`).then(async (r) => {
      const x = await r.json();
      if (!r.ok) throw new Error(x.error || "Chargement impossible");
      setClient(x.client); setF(x.fiche);
    }).catch((e) => setMessage({ ok: false, texte: e.message }));
  }, [id]);

  if (!f || !client) return <main className="mx-auto max-w-5xl p-8 text-muted-foreground">{message?.texte ?? "Chargement de la fiche juridique…"}</main>;
  const maj = <K extends keyof FicheJuridique>(k: K, v: FicheJuridique[K]) => setF({ ...f, [k]: v });
  const sous = <K extends "localisation" | "activitePrincipale" | "autresActivites" | "dirigeant" | "proprietaireLocal" | "regimeParticulier" | "cessation" | "cession">(k: K, cle: keyof FicheJuridique[K], v: unknown) => setF({ ...f, [k]: { ...f[k], [cle]: v } });
  const texte = (label: string, valeur: string, change: (v: string) => void, type = "text") => (
    <label className="block text-xs font-semibold text-muted-foreground">{label}<input type={type} className={`${champ} mt-1`} value={valeur} onChange={(e) => change(e.target.value)} /></label>
  );
  const nombre = (label: string, valeur: number | null, change: (v: number | null) => void) => (
    <label className="block text-xs font-semibold text-muted-foreground">{label}<input type="number" min={0} className={`${champ} mt-1`} value={valeur ?? ""} onChange={(e) => change(e.target.value === "" ? null : Number(e.target.value))} /></label>
  );
  const coche = (liste: string[], valeur: string, change: (l: string[]) => void) => (
    <label key={valeur} className="inline-flex items-center gap-2 text-sm mr-4"><input type="checkbox" checked={liste.includes(valeur)} onChange={(e) => change(e.target.checked ? [...liste, valeur] : liste.filter((x) => x !== valeur))} />{valeur}</label>
  );
  const rep = repartitionCapital(f);
  const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ");

  const enregistrer = async () => {
    setEnCours(true); setMessage(null);
    try {
      const r = await fetch(`/api/clients/${id}/fiche-juridique`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fiche: f, formeJuridique: client.formeJuridique ?? "" }) });
      const x = await r.json();
      if (!r.ok) throw new Error(x.error || "Enregistrement impossible");
      setF(x.fiche); setClient({ ...client, formeJuridique: x.formeJuridique ?? null }); setMessage({ ok: true, texte: "Fiche enregistrée." });
    } catch (e) { setMessage({ ok: false, texte: e instanceof Error ? e.message : "Enregistrement impossible" }); }
    finally { setEnCours(false); }
  };
  const telecharger = async (type: "DFE" | "DFC") => {
    setMessage(null);
    const r = await fetch(`/api/clients/${id}/declarations-ci?type=${type}`);
    if (!r.ok) { const x = await r.json().catch(() => ({})); setMessage({ ok: false, texte: x.error ?? "Erreur." }); return; }
    const manquants = decodeURIComponent(r.headers.get("X-Manquants") ?? "");
    const provisoire = r.headers.get("X-Provisoire") === "1";
    const blob = await r.blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${type === "DFE" ? "Declaration fiscale d'existence" : "Declaration de cessation ou cession"} ${nom}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    const base = provisoire ? "Déclaration préremplie sur le modèle provisoire (rubriques de l'imprimé ivoirien, à vérifier auprès de l'administration du pays)." : "Déclaration préremplie à partir de la fiche enregistrée.";
    setMessage({ ok: !manquants && !provisoire, texte: manquants ? `${base} Encore vide : ${manquants}.` : base });
  };

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <Link href={`/clients/${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> {nom}</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Fiche juridique et fiscale</h1>
          <p className="page-subtitle">Renseignements des déclarations d&apos;existence, de modification et de cessation, en plus de la fiche dossier (raison sociale, RCCM, numéro fiscal, adresse).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void enregistrer()} disabled={enCours} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" />{enCours ? "Enregistrement…" : "Enregistrer"}</button>
          <button onClick={() => void telecharger("DFE")} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"><Download className="h-4 w-4" />{client.country === "CI" ? "Déclaration d'existence (DFE)" : "Déclaration d'existence (modèle provisoire)"}</button>
          <button onClick={() => void telecharger("DFC")} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"><Download className="h-4 w-4" />{client.country === "CI" ? "Déclaration de cessation (DFC)" : "Déclaration de cessation (modèle provisoire)"}</button>
        </div>
      </header>
      {message && <p className={`rounded-lg p-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{message.texte}</p>}
      <p className="text-xs text-muted-foreground">Les déclarations reprennent les rubriques des imprimés de la DGI de Côte d&apos;Ivoire (personnes morales){client.country !== "CI" ? ", avec l'en-tête et l'identifiant fiscal du pays du dossier, en modèle provisoire tant que l'imprimé officiel de ce pays n'est pas intégré" : ""}. Elles sont préremplies à partir de la fiche enregistrée : enregistrez avant de télécharger.</p>

      <Section titre="Identification complémentaire">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-xs font-semibold text-muted-foreground">Forme juridique<input list="formes-juridiques" className={`${champ} mt-1`} value={client.formeJuridique ?? ""} onChange={(e) => setClient({ ...client, formeJuridique: e.target.value })} /><datalist id="formes-juridiques">{["SA", "SAS", "SARL", "SARLU", "SNC", "SCS", "GIE", "Société en participation", "Association", "Entreprise individuelle"].map((x) => <option key={x} value={x} />)}</datalist></label>
          {texte("Sigle", f.sigle, (v) => maj("sigle", v))}
          {texte("Téléphones", f.telephones, (v) => maj("telephones", v))}
          {texte("Fax", f.fax, (v) => maj("fax", v))}
          {texte("Adresse postale (BP)", f.adressePostale, (v) => maj("adressePostale", v))}
          {texte("RCCM délivré le", f.rccmDelivreLe, (v) => maj("rccmDelivreLe", v), "date")}
          {texte("RCCM délivré par", f.rccmDelivrePar, (v) => maj("rccmDelivrePar", v))}
          {texte(client.country === "CI" ? "Code CDI (centre des impôts)" : "Centre des impôts", f.codeCdi, (v) => maj("codeCdi", v))}
          {texte("Code activité", f.codeActivite, (v) => maj("codeActivite", v))}
          {client.country === "CI" && <label className="block text-xs font-semibold text-muted-foreground">Régime d&apos;imposition<select className={`${champ} mt-1`} value={f.regimeImposition} onChange={(e) => maj("regimeImposition", e.target.value as FicheJuridique["regimeImposition"])}><option value="">D&apos;après le régime du dossier</option><option value="RNI">RNI — réel normal</option><option value="RSI">RSI — réel simplifié</option><option value="IM">IM — impôt des microentreprises</option><option value="TEE">TEE — taxe de l&apos;entreprenant</option></select></label>}
        </div>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.employeur} onChange={(e) => maj("employeur", e.target.checked)} />Employeur</label>
        <div><p className="text-xs font-semibold text-muted-foreground mb-1">Obligations fiscales</p>{(client.country === "CI" ? OBLIGATIONS_CI : OBLIGATIONS_GENERIQUES).map((o) => coche(f.obligations, o, (l) => maj("obligations", l)))}</div>
        {texte("Autres obligations (à préciser)", f.autresObligations, (v) => maj("autresObligations", v))}
      </Section>

      <Section titre="Localisation du siège social">
        <div className="grid gap-3 md:grid-cols-3">
          {(["ville", "commune", "quartier", "rue", "lot", "ilot", "section", "parcelle", "titreFoncier"] as const).map((k) => texte({ ville: "Ville", commune: "Commune", quartier: "Quartier", rue: "Rue", lot: "Lot n°", ilot: "Ilot", section: "Section cadastrale", parcelle: "Parcelle", titreFoncier: "Titre foncier n°" }[k], f.localisation[k], (v) => sous("localisation", k, v)))}
        </div>
      </Section>

      <Section titre="Autres établissements">
        {f.etablissements.map((e, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[1fr_120px_2fr_auto] items-end">
            <select className={champ} value={e.nature} onChange={(x) => maj("etablissements", f.etablissements.map((y, j) => (j === i ? { ...y, nature: x.target.value } : y)))}>{NATURES_ETABLISSEMENT.map((n) => <option key={n}>{n}</option>)}</select>
            <input type="number" min={0} className={champ} value={e.nombre} onChange={(x) => maj("etablissements", f.etablissements.map((y, j) => (j === i ? { ...y, nombre: Number(x.target.value) } : y)))} />
            <input className={champ} placeholder="Localité" value={e.localite} onChange={(x) => maj("etablissements", f.etablissements.map((y, j) => (j === i ? { ...y, localite: x.target.value } : y)))} />
            <button aria-label="Retirer" onClick={() => maj("etablissements", f.etablissements.filter((_, j) => j !== i))} className="p-2 text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <button onClick={() => maj("etablissements", [...f.etablissements, { nature: "Magasin", nombre: 1, localite: "" }])} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Ajouter un établissement</button>
      </Section>

      <Section titre="Activités">
        <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
          {texte("Activité principale — nature exacte", f.activitePrincipale.nature, (v) => sous("activitePrincipale", "nature", v))}
          {texte("Date de début", f.activitePrincipale.debut, (v) => sous("activitePrincipale", "debut", v), "date")}
          {texte("Autres activités — nature exacte", f.autresActivites.nature, (v) => sous("autresActivites", "nature", v))}
          {texte("Date de début", f.autresActivites.debut, (v) => sous("autresActivites", "debut", v), "date")}
        </div>
        <div className="max-w-xs">{nombre("Chiffre d'affaires prévisionnel (DFE)", f.chiffreAffairesPrevisionnel, (v) => maj("chiffreAffairesPrevisionnel", v))}</div>
      </Section>

      <Section titre="Capital et associés" aide="Les six premiers associés figurent sur l'imprimé ; les suivants vont dans un état annexé, produit automatiquement.">
        <div className="max-w-xs">{nombre("Capital social", f.capitalSocial, (v) => maj("capitalSocial", v))}</div>
        {f.associes.map((a, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[2fr_2fr_1fr_1fr_70px_auto] items-center">
            <input className={champ} placeholder="Nom et prénoms ou raison sociale" value={a.nom} onChange={(x) => maj("associes", f.associes.map((y, j) => (j === i ? { ...y, nom: x.target.value } : y)))} />
            <input className={champ} placeholder="Adresse" value={a.adresse} onChange={(x) => maj("associes", f.associes.map((y, j) => (j === i ? { ...y, adresse: x.target.value } : y)))} />
            <input className={champ} placeholder="Nationalité" value={a.nationalite} onChange={(x) => maj("associes", f.associes.map((y, j) => (j === i ? { ...y, nationalite: x.target.value } : y)))} />
            <input type="number" min={0} className={champ} placeholder="Montant" value={a.montant || ""} onChange={(x) => maj("associes", f.associes.map((y, j) => (j === i ? { ...y, montant: Number(x.target.value) } : y)))} />
            <span className="text-right text-sm tabular-nums">{rep.lignes[i]?.pourcentage ?? 0} %</span>
            <button aria-label="Retirer" onClick={() => maj("associes", f.associes.filter((_, j) => j !== i))} className="p-2 text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <button onClick={() => maj("associes", [...f.associes, { nom: "", adresse: "", nationalite: "", montant: 0 }])} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Ajouter un associé</button>
        {f.associes.length > 0 && <p className={`text-sm ${rep.ecart ? "text-amber-700" : "text-muted-foreground"}`}>Total des parts : {rep.total.toLocaleString("fr-FR")}{rep.ecart ? ` — écart de ${rep.ecart.toLocaleString("fr-FR")} avec le capital social` : ""}</p>}
      </Section>

      <Section titre="Dirigeant">
        <div className="grid gap-3 md:grid-cols-3">
          {texte("Nom et prénoms", f.dirigeant.nom, (v) => sous("dirigeant", "nom", v))}
          {texte("Qualité", f.dirigeant.qualite, (v) => sous("dirigeant", "qualite", v))}
          {texte("BP", f.dirigeant.bp, (v) => sous("dirigeant", "bp", v))}
          {texte("Téléphone", f.dirigeant.tel, (v) => sous("dirigeant", "tel", v))}
          {texte("Email", f.dirigeant.email, (v) => sous("dirigeant", "email", v), "email")}
        </div>
      </Section>

      <Section titre="Propriétaire du local professionnel" aide="Le suivi comptable est rempli avec les coordonnées du cabinet.">
        <div className="grid gap-3 md:grid-cols-3">
          {texte("Nom ou raison sociale", f.proprietaireLocal.nom, (v) => sous("proprietaireLocal", "nom", v))}
          {texte("N° de compte contribuable", f.proprietaireLocal.ncc, (v) => sous("proprietaireLocal", "ncc", v))}
          {texte("Adresse postale", f.proprietaireLocal.adresse, (v) => sous("proprietaireLocal", "adresse", v))}
          {texte("Email", f.proprietaireLocal.email, (v) => sous("proprietaireLocal", "email", v), "email")}
          {texte("Téléphone", f.proprietaireLocal.tel, (v) => sous("proprietaireLocal", "tel", v))}
          {texte("Fax", f.proprietaireLocal.fax, (v) => sous("proprietaireLocal", "fax", v))}
        </div>
      </Section>

      <Section titre="Régime particulier">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-xs font-semibold text-muted-foreground">Nature<select className={`${champ} mt-1`} value={f.regimeParticulier.nature} onChange={(e) => sous("regimeParticulier", "nature", e.target.value)}><option value="">Aucun</option>{REGIMES_PARTICULIERS.map((n) => <option key={n}>{n}</option>)}</select></label>
          {texte("À préciser", f.regimeParticulier.precision, (v) => sous("regimeParticulier", "precision", v))}
          <label className="block text-xs font-semibold text-muted-foreground">Exonération<select className={`${champ} mt-1`} value={f.regimeParticulier.exoneration} onChange={(e) => sous("regimeParticulier", "exoneration", e.target.value)}><option value="">—</option><option value="TOTALE">Totale</option><option value="PARTIELLE">Partielle</option></select></label>
          {texte("Début de l'exonération", f.regimeParticulier.debut, (v) => sous("regimeParticulier", "debut", v), "date")}
          {texte("Fin de l'exonération", f.regimeParticulier.fin, (v) => sous("regimeParticulier", "fin", v), "date")}
          {nombre("Montant de l'exonération", f.regimeParticulier.montant, (v) => sous("regimeParticulier", "montant", v))}
        </div>
      </Section>

      <Section titre="Cessation ou cession d'activité" aide="Seulement pour la déclaration de cessation ou de cession (DFC).">
        <div className="grid gap-3 md:grid-cols-3">
          {texte("Suspension d'activité souscrite le", f.cessation.suspensionLe, (v) => sous("cessation", "suspensionLe", v), "date")}
          {texte("Date de la cessation", f.cessation.date, (v) => sous("cessation", "date", v), "date")}
          <label className="block text-xs font-semibold text-muted-foreground">Motif<select className={`${champ} mt-1`} value={f.cessation.motif} onChange={(e) => sous("cessation", "motif", e.target.value)}><option value="">—</option>{MOTIFS_CESSATION.map((m) => <option key={m}>{m}</option>)}</select></label>
        </div>
        {texte("Motif à préciser", f.cessation.precision, (v) => sous("cessation", "precision", v))}
        <div><p className="text-xs font-semibold text-muted-foreground mb-1">Impôts et taxes dus à la date de cessation ou de cession</p>{IMPOTS_CESSATION_CI.map((i) => coche(f.cessation.impotsDus, i, (l) => sous("cessation", "impotsDus", l)))}</div>
        {texte("Autres impôts à préciser", f.cessation.autresImpots, (v) => sous("cessation", "autresImpots", v))}
        <div className="grid gap-3 md:grid-cols-3 pt-2">
          {texte("Date de la cession", f.cession.date, (v) => sous("cession", "date", v), "date")}
          {nombre("Bénéfice déclaré lors de la cession", f.cession.beneficeDeclare, (v) => sous("cession", "beneficeDeclare", v))}
          {nombre("Montant de la cession", f.cession.montant, (v) => sous("cession", "montant", v))}
          {texte("Cessionnaire", f.cession.cessionnaire, (v) => sous("cession", "cessionnaire", v))}
          {texte("N° de compte contribuable du cessionnaire", f.cession.ncc, (v) => sous("cession", "ncc", v))}
          {texte("Adresse du cessionnaire", f.cession.adresse, (v) => sous("cession", "adresse", v))}
          {texte("BP", f.cession.bp, (v) => sous("cession", "bp", v))}
          {texte("Téléphone", f.cession.tel, (v) => sous("cession", "tel", v))}
        </div>
      </Section>

      <div className="flex justify-end"><button onClick={() => void enregistrer()} disabled={enCours} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" />{enCours ? "Enregistrement…" : "Enregistrer"}</button></div>
    </main>
  );
}

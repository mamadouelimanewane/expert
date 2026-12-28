"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, CheckCircle2, Info, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

// ─────────────────────────────────────────────────────────────────────────────
// Connecteurs du cabinet : FNE (certification des factures par la DGI de Côte
// d'Ivoire) et PI-SPI (paiement instantané de la BCEAO, via un établissement
// agréé). Les clés sont chiffrées dès l'enregistrement et ne sont plus jamais
// affichées : seuls leurs quatre derniers caractères restent visibles.
// ─────────────────────────────────────────────────────────────────────────────

type Vue = {
  pays: string; estAdmin: boolean;
  fne: { url: string; apercu: string; pointDeVente: string; etablissement: string; mode: string; majLe: string } | null;
  pispi: { partenaire: string; url: string; apercu: string; alias: string | null; majLe: string } | null;
  pispiEtat: { etape: string; message: string };
};

const URL_TEST = "http://54.247.95.108/ws";
const champ = "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

export default function ConnecteursPage() {
  const [v, setV] = useState<Vue | null>(null);
  const [fne, setFne] = useState({ url: URL_TEST, cle: "", pointDeVente: "", etablissement: "", mode: "TEST" });
  const [pispi, setPispi] = useState({ partenaire: "", url: "", cle: "", alias: "" });
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    const r = await fetch("/api/cabinet/connecteurs");
    const j = await r.json();
    if (!r.ok) { toast.error(j.error || "Chargement impossible."); return; }
    setV(j);
    if (j.fne) setFne({ url: j.fne.url, cle: "", pointDeVente: j.fne.pointDeVente, etablissement: j.fne.etablissement, mode: j.fne.mode });
    if (j.pispi) setPispi({ partenaire: j.pispi.partenaire, url: j.pispi.url, cle: "", alias: j.pispi.alias ?? "" });
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const envoyer = async (corps: object, succes: string) => {
    setOccupe(true);
    try {
      const r = await fetch("/api/cabinet/connecteurs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Échec.");
      toast.success(succes);
      await charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  if (!v) return <LoadingState label="Chargement des connecteurs…" />;
  const lecture = !v.estAdmin;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <Link href="/settings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="h-4 w-4" /> Paramètres</Link>
      <div>
        <h1 className="page-title">Facture électronique et paiements</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connexions officielles du cabinet. Les clés sont chiffrées dès l&apos;enregistrement et ne sont plus jamais affichées.</p>
        {lecture && <p className="mt-2 rounded-lg bg-muted p-2 text-xs">Lecture seule : seul l&apos;administrateur du cabinet peut modifier ces réglages.</p>}
      </div>

      <section className="apix-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-primary" /> FNE — Côte d&apos;Ivoire</h2>
          {v.fne ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Configurée ({v.fne.mode === "PRODUCTION" ? "production" : "test"}) · clé {v.fne.apercu}</span> : <span className="text-xs text-muted-foreground">Non configurée</span>}
        </div>
        <div className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
          <p className="flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>Depuis le 31 janvier 2026, toute facture émise en Côte d&apos;Ivoire doit être certifiée par la plateforme FNE de la DGI. Démarche : inscription sur la plateforme de test, envoi de factures spécimens à la DGI, puis la DGI communique l&apos;adresse de production et affiche la clé API dans votre espace FNE (onglet Paramétrage, visible du gestionnaire principal).</span></p>
          {v.pays !== "CI" && <p className="mt-2">Votre cabinet est enregistré au pays « {v.pays} » : la certification FNE ne s&apos;applique qu&apos;aux cabinets ivoiriens (pays modifiable dans la fiche du cabinet).</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Adresse de la plateforme<input disabled={lecture} className={champ} value={fne.url} onChange={(e) => setFne({ ...fne, url: e.target.value })} placeholder={URL_TEST} /><span className="text-xs font-normal text-muted-foreground">Plateforme de test de la DGI par défaut ; remplacez-la par l&apos;adresse de production reçue de la DGI.</span></label>
          <label className="text-sm font-medium sm:col-span-2">Clé API FNE<input disabled={lecture} type="password" autoComplete="off" className={champ} value={fne.cle} onChange={(e) => setFne({ ...fne, cle: e.target.value })} placeholder={v.fne ? `Clé enregistrée ${v.fne.apercu} — laisser vide pour la garder` : "Collez la clé de votre espace FNE"} /></label>
          <label className="text-sm font-medium">Point de vente<input disabled={lecture} className={champ} value={fne.pointDeVente} onChange={(e) => setFne({ ...fne, pointDeVente: e.target.value })} placeholder="Tel qu'enregistré dans l'espace FNE" /></label>
          <label className="text-sm font-medium">Établissement<input disabled={lecture} className={champ} value={fne.etablissement} onChange={(e) => setFne({ ...fne, etablissement: e.target.value })} placeholder="Tel qu'enregistré dans l'espace FNE" /></label>
          <label className="text-sm font-medium">Environnement
            <select disabled={lecture} className={champ} value={fne.mode} onChange={(e) => setFne({ ...fne, mode: e.target.value })}><option value="TEST">Test (factures spécimens)</option><option value="PRODUCTION">Production</option></select>
          </label>
        </div>
        {!lecture && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={occupe} onClick={() => envoyer({ fne }, "Connexion FNE enregistrée.")} className="apix-btn inline-flex items-center gap-1.5"><Save className="h-4 w-4" /> Enregistrer</button>
            {v.fne && <button type="button" disabled={occupe} onClick={async () => { if (await confirmer("Supprimer la connexion FNE ? Les factures ne pourront plus être certifiées depuis Cabinet 360.", { danger: true, confirmer: "Supprimer" })) envoyer({ supprimer: "fne" }, "Connexion FNE supprimée."); }} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm"><Trash2 className="h-4 w-4" /> Supprimer</button>}
          </div>
        )}
      </section>

      <section className="apix-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><Banknote className="h-5 w-5 text-primary" /> Paiement instantané PI-SPI (BCEAO)</h2>
          <span className={`text-xs font-semibold ${v.pispiEtat.etape === "PRET" ? "text-emerald-700" : "text-amber-700"}`}>{v.pispiEtat.etape === "PRET" ? "Actif" : v.pispiEtat.etape === "AUCUN_PARTENAIRE" ? "Non branché" : "En préparation"}</span>
        </div>
        <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{v.pispiEtat.message} L&apos;accès à PI-SPI se fait par une banque ou un établissement de paiement agréé « API Business » par la BCEAO ; renseignez-le ici dès que vous avez signé avec lui.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Établissement agréé<input disabled={lecture} className={champ} value={pispi.partenaire} onChange={(e) => setPispi({ ...pispi, partenaire: e.target.value })} placeholder="Nom de la banque ou de l'établissement" /></label>
          <label className="text-sm font-medium">Alias de paiement du cabinet<input disabled={lecture} className={champ} value={pispi.alias} onChange={(e) => setPispi({ ...pispi, alias: e.target.value })} placeholder="Fourni par l'établissement" /></label>
          <label className="text-sm font-medium sm:col-span-2">Adresse de l&apos;interface du partenaire<input disabled={lecture} className={champ} value={pispi.url} onChange={(e) => setPispi({ ...pispi, url: e.target.value })} placeholder="https://…" /></label>
          <label className="text-sm font-medium sm:col-span-2">Clé d&apos;accès<input disabled={lecture} type="password" autoComplete="off" className={champ} value={pispi.cle} onChange={(e) => setPispi({ ...pispi, cle: e.target.value })} placeholder={v.pispi?.apercu ? `Clé enregistrée ${v.pispi.apercu} — laisser vide pour la garder` : "Fournie par l'établissement"} /></label>
        </div>
        {!lecture && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={occupe} onClick={() => envoyer({ pispi }, "Partenaire PI-SPI enregistré.")} className="apix-btn inline-flex items-center gap-1.5"><Save className="h-4 w-4" /> Enregistrer</button>
            {v.pispi && <button type="button" disabled={occupe} onClick={async () => { if (await confirmer("Supprimer le partenaire PI-SPI ?", { danger: true, confirmer: "Supprimer" })) envoyer({ supprimer: "pispi" }, "Partenaire PI-SPI supprimé."); }} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm"><Trash2 className="h-4 w-4" /> Supprimer</button>}
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { AlertTriangle, Banknote, CheckCircle2, FileWarning, Loader2, UploadCloud } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { detecterColonnes, lireReleve } from "@/lib/mobile-money/releve";
import { compteBanqueParDefaut, controleSoldes, estCAMT053, estMT940, lireCAMT053, lireMT940, proposerEcritureBancaire, type LigneBanque } from "@/lib/banque/releve-bancaire";

// Relevés bancaires des dossiers : MT940 (format SWIFT exporté par les banques)
// ou CSV / Excel. Aperçu des écritures proposées avant tout envoi ; à l'import,
// les règles déjà validées par le cabinet sur ce dossier passent en premier.

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });
const BANQUES = ["CBAO", "SGBS", "BICIS", "Ecobank", "BOA", "BHS", "Banque Atlantique", "UBA", "Orabank", "CBI", "BNDE", "Coris Bank", "Autre"];

export default function RelevesBancairesPage() {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [banque, setBanque] = useState("CBAO");
  const [compte, setCompte] = useState("521100");
  const [fichier, setFichier] = useState<File | null>(null);
  const [lignes, setLignes] = useState<LigneBanque[]>([]);
  const [rejets, setRejets] = useState<string[]>([]);
  const [controle, setControle] = useState<{ ok: boolean; ecart: number } | null>(null);
  const [erreur, setErreur] = useState("");
  const [lecture, setLecture] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [resultat, setResultat] = useState<{ importees: number; doublons: number; ecritures: number; piecesAReclamer: number; parMemoire: number } | null>(null);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json())
      .then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() }))))
      .catch(() => {});
  }, []);

  const compteBanque = useMemo(() => ({ ...compteBanqueParDefaut(banque), numero: compte }), [banque, compte]);
  const ecritures = useMemo(() => lignes.map((l) => proposerEcritureBancaire(l, compteBanque)), [lignes, compteBanque]);
  const totaux = useMemo(() => ({
    entrees: lignes.filter((l) => l.sens === "IN").reduce((s, l) => s + l.montant, 0),
    sorties: lignes.filter((l) => l.sens === "OUT").reduce((s, l) => s + l.montant, 0),
    attente: ecritures.filter((e) => e.debit.numero === "471000" || e.credit.numero === "471000").length,
    pieces: ecritures.filter((e) => e.pieceAttendue).length,
  }), [lignes, ecritures]);

  const lireFichier = async (f: File) => {
    setFichier(f); setLignes([]); setRejets([]); setErreur(""); setResultat(null); setControle(null); setLecture(true);
    try {
      if (/\.(sta|mt940|940|txt|xml)$/i.test(f.name)) {
        const texte = await f.text();
        if (estCAMT053(texte)) {
          const r = lireCAMT053(texte);
          setLignes(r.lignes); setRejets(r.rejets); setControle(controleSoldes(r));
          if (!r.lignes.length) setErreur("Aucun mouvement comptabilisé lisible dans ce relevé camt.053.");
          return;
        }
        if (estMT940(texte)) {
          const r = lireMT940(texte);
          setLignes(r.lignes); setRejets(r.rejets); setControle(controleSoldes(r));
          if (!r.lignes.length) setErreur("Aucun mouvement lisible dans ce relevé MT940.");
          return;
        }
      }
      let wb: XLSX.WorkBook;
      if (/\.(csv|txt)$/i.test(f.name)) {
        const texte = await f.text();
        const premiere = texte.split(/\r?\n/)[0] ?? "";
        const sep = [";", "\t", "|", ","].map((c) => ({ c, n: premiere.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
        wb = XLSX.read(texte, { type: "string", FS: sep, raw: true });
      } else {
        wb = XLSX.read(await f.arrayBuffer(), { type: "array", raw: false, cellDates: false });
      }
      const brutes: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false, raw: true });
      const i = brutes.slice(0, 30).findIndex((r) => detecterColonnes(r) !== null);
      if (i < 0) { setErreur("En-tête introuvable : il faut au moins une colonne Date et une colonne Montant (ou Débit / Crédit)."); return; }
      const { transactions, rejets: rj } = lireReleve(brutes.slice(i + 1), detecterColonnes(brutes[i])!, i + 2);
      setLignes(transactions.map((t) => ({ date: t.date, libelle: [t.libelle, t.contrepartie].filter(Boolean).join(" — ").slice(0, 300), reference: t.reference.startsWith(`${t.date}-`) ? "" : t.reference, sens: t.sens, montant: t.montant })));
      setRejets(rj);
      if (!transactions.length) setErreur("Aucun mouvement lisible dans ce fichier.");
    } catch {
      setErreur("Fichier illisible. Formats acceptés : MT940 (.sta, .mt940, .txt), .xlsx, .xls, .csv.");
    } finally { setLecture(false); }
  };

  const importer = async () => {
    if (!clientId) { toast.warning("Sélectionnez le dossier client."); return; }
    setEnvoi(true);
    try {
      const r = await fetch("/api/banque/import-releve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, banque, compte, lignes }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error || "Import refusé"); return; }
      setResultat(d);
      toast.success(`${d.importees} mouvement(s) importé(s)`);
    } catch { toast.error("Import impossible."); } finally { setEnvoi(false); }
  };

  const champ = "mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm";
  return (
    <div className="space-y-6">
      <div>
        <h2 className="page-title flex items-center gap-2"><Banknote /> Relevés bancaires des dossiers</h2>
        <p className="page-subtitle">Déposez le relevé exporté de la banque (MT940, Excel ou CSV) : chaque mouvement devient une écriture proposée et justifiée. Les libellés que le cabinet a déjà validés sur ce dossier sont imputés comme la dernière fois ; un relevé importé deux fois n&apos;ajoute rien.</p>
      </div>

      <div className="apix-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
        <label className="block"><span className="text-[11px] font-bold uppercase text-muted-foreground">Dossier client</span>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={champ}><option value="">Sélectionner…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        </label>
        <label className="block"><span className="text-[11px] font-bold uppercase text-muted-foreground">Banque</span>
          <select value={banque} onChange={(e) => setBanque(e.target.value)} className={champ}>{BANQUES.map((b) => <option key={b}>{b}</option>)}</select>
        </label>
        <label className="block"><span className="text-[11px] font-bold uppercase text-muted-foreground">Compte de banque</span>
          <input value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, "").slice(0, 8))} className={champ} placeholder="521100" />
        </label>
        <label className="flex cursor-pointer items-center justify-center gap-2 self-end rounded-lg border-2 border-dashed border-border px-3 py-2.5 text-sm font-semibold hover:border-primary">
          {lecture ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{fichier ? fichier.name : "Choisir le relevé"}
          <input type="file" accept=".sta,.mt940,.940,.txt,.xml,.xlsx,.xls,.csv,.pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => e.target.files?.[0] && lireFichier(e.target.files[0])} />
        </label>
      </div>
      {!/^52\d{2,6}$/.test(compte) && <p className="text-xs text-[#B45309]">Le compte de banque doit commencer par 52 (classe 5 SYSCOHADA) ; 521100 sera utilisé sinon.</p>}

      {erreur && <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-[#991B1B]"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />{erreur}</div>}

      {lignes.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[["Mouvements", String(lignes.length)], ["Crédits", fcfa(totaux.entrees)], ["Débits", fcfa(totaux.sorties)], ["En compte d'attente", String(totaux.attente)], ["Pièces à réclamer", String(totaux.pieces)]].map(([k, v]) => (
              <div key={k} className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className="mt-1 text-lg font-bold">{v}</div></div>
            ))}
          </div>
          {controle && (
            <p className={cn("rounded-lg p-3 text-sm font-medium", controle.ok ? "bg-emerald-50 text-[#065F46]" : "bg-red-50 text-[#991B1B]")}>
              {controle.ok ? "Contrôle du relevé : solde d'ouverture + mouvements = solde de clôture." : `Contrôle du relevé : écart de ${fcfa(controle.ecart)} entre les mouvements et les soldes. Vérifiez qu'il ne manque pas de page.`}
            </p>
          )}
          {rejets.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-[#78350F]">
              <div className="flex items-center gap-2 font-semibold"><FileWarning className="h-4 w-4" />{rejets.length} ligne(s) non reprise(s)</div>
              <ul className="mt-1 list-disc pl-5">{rejets.slice(0, 10).map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
          <div className="apix-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-[11px] uppercase text-muted-foreground"><tr><th className="p-3">Date</th><th className="p-3">Libellé</th><th className="p-3">Débit</th><th className="p-3">Crédit</th><th className="p-3 text-right">Montant</th><th className="p-3">Justification</th></tr></thead>
              <tbody>
                {ecritures.slice(0, 300).map((e, i) => (
                  <tr key={i} className={cn("border-t border-border", e.pieceAttendue && "bg-amber-50/60")}>
                    <td className="p-3 whitespace-nowrap">{dateFr(e.date)}</td><td className="p-3">{e.libelle}</td>
                    <td className="p-3 font-mono">{e.debit.numero}</td><td className="p-3 font-mono">{e.credit.numero}</td>
                    <td className="p-3 text-right whitespace-nowrap">{fcfa(e.montant)}</td>
                    <td className="p-3 text-xs text-muted-foreground">{e.justification}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ecritures.length > 300 && <p className="p-3 text-xs text-muted-foreground">Aperçu limité aux 300 premières lignes ; toutes seront importées.</p>}
          </div>
          {resultat ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-[#065F46]">
              <CheckCircle2 className="h-5 w-5" />
              {resultat.importees} mouvement(s) importé(s){resultat.doublons ? `, ${resultat.doublons} déjà présent(s) ignoré(s)` : ""} · {resultat.ecritures} écriture(s) en attente{resultat.parMemoire ? `, dont ${resultat.parMemoire} imputée(s) par la mémoire du cabinet` : ""} · {resultat.piecesAReclamer} pièce(s) à réclamer. <a href="/comptabilite/revue-imputations" className="font-semibold underline">Revoir et valider</a>
            </div>
          ) : (
            <button onClick={importer} disabled={envoi || !clientId} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}Importer {lignes.length} mouvement(s) — écritures en attente de validation
            </button>
          )}
        </>
      )}
    </div>
  );
}

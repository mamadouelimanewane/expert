"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { UploadCloud, CheckCircle2, AlertTriangle, ArrowRight, Loader2, Repeat2, ShieldCheck } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
    agregerEcritures,
    detecterExportEcritures,
    type ResultatMigration,
    type SourceMigration,
} from "@/lib/ohada/migration-ecritures";

// ─────────────────────────────────────────────────────────────────────────────
// Migration depuis un autre logiciel comptable (azô, Sage, Odoo, Excel…).
//
// Le cabinet dépose l'export des écritures (grand livre, journaux ou FEC) ;
// la structure est reconnue dans le navigateur, la balance est reconstituée
// jusqu'au mois de clôture, puis enregistrée par la même API que l'import de
// balance (validation serveur, contrôle d'équilibre, journal d'audit). Aucun
// fichier ne quitte le poste avant que l'utilisateur ait validé l'aperçu.
// ─────────────────────────────────────────────────────────────────────────────

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—");

const SOURCES: { nom: string; export: string }[] = [
    { nom: "azô", export: "Grand livre ou journaux exportés en Excel / CSV" },
    { nom: "Sage (Saari, i7, 100)", export: "Export des écritures (Montant + Sens, ou Débit / Crédit)" },
    { nom: "Odoo", export: "Comptabilité › Écritures comptables › Exporter" },
    { nom: "FEC", export: "Fichier des écritures comptables (texte tabulé ou « | »)" },
    { nom: "Excel maison", export: "Une ligne par écriture : Date, Compte, Débit, Crédit" },
];

const LIBELLE_SOURCE: Record<SourceMigration, string> = {
    FEC: "Fichier des écritures comptables (FEC)",
    Sage: "Export type Sage (Montant + Sens)",
    Odoo: "Export Odoo",
    "Générique": "Export d'écritures (Débit / Crédit)",
};

export default function MigrationLogicielPage() {
    const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
    const [clientId, setClientId] = useState("");
    const [periode, setPeriode] = useState(`${new Date().getFullYear() - 1}-12`);
    const [fichier, setFichier] = useState<File | null>(null);
    const [brut, setBrut] = useState<{ lignes: unknown[][]; premiereLigne: number } | null>(null);
    const [detection, setDetection] = useState<ReturnType<typeof detecterExportEcritures> | null>(null);
    const [lecture, setLecture] = useState(false);
    const [erreur, setErreur] = useState("");
    const [envoi, setEnvoi] = useState(false);
    const [enregistre, setEnregistre] = useState<{ periode: string; nbLignes: number; equilibree: boolean } | null>(null);
    const [dragActive, setDragActive] = useState(false);

    useEffect(() => {
        fetch("/api/clients?limit=200&isActive=true")
            .then((r) => r.json())
            .then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() }))))
            .catch(() => {});
    }, []);

    // La balance est recalculée à chaque changement de période : on peut
    // migrer plusieurs exercices depuis un même export.
    const resultat: ResultatMigration | null = useMemo(() => {
        if (!brut || !detection?.ok) return null;
        return agregerEcritures(brut.lignes, detection.colonnes, periode, brut.premiereLigne);
    }, [brut, detection, periode]);

    const equilibree = resultat ? Math.abs(resultat.totalDebit - resultat.totalCredit) <= 1 : false;

    const lireFichier = async (f: File) => {
        setFichier(f); setBrut(null); setDetection(null); setErreur(""); setEnregistre(null);
        setLecture(true);
        try {
            let wb: XLSX.WorkBook;
            if (/\.(csv|txt)$/i.test(f.name)) {
                const texte = await f.text();
                const premiere = texte.split(/\r?\n/)[0] ?? "";
                const sep = [";", "\t", "|", ","].map((c) => ({ c, n: premiere.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
                wb = XLSX.read(texte, { type: "string", FS: sep, raw: true });
            } else {
                wb = XLSX.read(await f.arrayBuffer(), { type: "array", raw: false, cellDates: false });
            }
            const feuille = wb.Sheets[wb.SheetNames[0]];
            const lignes: unknown[][] = XLSX.utils.sheet_to_json(feuille, { header: 1, blankrows: false, raw: true });
            const iEntete = lignes.slice(0, 30).findIndex((r) => {
                const t = r.map((c) => String(c ?? "").toLowerCase()).join(" ");
                return /compte|comptenum/.test(t) && /(debit|débit|montant)/.test(t);
            });
            if (iEntete < 0) { setErreur("Ligne d'en-tête introuvable : l'export doit comporter au moins les colonnes Date, Compte, Débit et Crédit (ou Montant et Sens)."); return; }
            const det = detecterExportEcritures(lignes[iEntete]);
            setDetection(det);
            if (!det.ok) { setErreur(det.raison); return; }
            setBrut({ lignes: lignes.slice(iEntete + 1), premiereLigne: iEntete + 2 });
        } catch {
            setErreur("Fichier illisible. Formats acceptés : .xlsx, .xls, .csv, .txt (FEC).");
        } finally { setLecture(false); }
    };

    const enregistrer = async () => {
        if (!clientId) { toast.warning("Sélectionnez le dossier client."); return; }
        if (!resultat || resultat.lignes.length === 0) return;
        setEnvoi(true);
        try {
            const r = await fetch("/api/comptabilite/balance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ clientId, periode, fichier: `Migration ${detection?.ok ? detection.source : ""} — ${fichier?.name ?? ""}`, lignes: resultat.lignes }),
            });
            const d = await r.json();
            if (!r.ok) { toast.error(d.error || "Import refusé"); return; }
            setEnregistre({ periode: d.balance.periode, nbLignes: d.balance.nbLignes, equilibree: d.balance.equilibree });
            (d.avertissements ?? []).forEach((a: string) => toast.warning(a, { duration: 9000 }));
            toast.success(`Balance ${d.balance.periode} reprise : ${d.balance.nbLignes} comptes`);
        } catch {
            toast.error("Enregistrement impossible.");
        } finally { setEnvoi(false); }
    };

    const drag = (e: React.DragEvent, actif: boolean) => { e.preventDefault(); e.stopPropagation(); setDragActive(actif); };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="page-title">Migration depuis un autre logiciel</h2>
                <p className="page-subtitle">Reprenez un dossier tenu sous azô, Sage, Odoo ou Excel : déposez l&apos;export des écritures, Cabinet 360 reconstitue la balance de clôture et l&apos;intègre au dossier, sans ressaisie.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    <div className="apix-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Dossier client</span>
                            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm">
                                <option value="">Sélectionner un client…</option>
                                {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Mois de clôture</span>
                            <input type="month" value={periode} onChange={(e) => setPeriode(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm" />
                            <span className="block mt-1 text-[11px] text-muted-foreground">Les écritures postérieures à ce mois sont exclues de la balance.</span>
                        </label>
                    </div>

                    <div
                        onDragEnter={(e) => drag(e, true)} onDragOver={(e) => drag(e, true)} onDragLeave={(e) => drag(e, false)}
                        onDrop={(e) => { drag(e, false); const f = e.dataTransfer.files?.[0]; if (f) lireFichier(f); }}
                        className={cn("relative apix-card p-8 border-2 border-dashed text-center transition-colors", dragActive ? "border-primary bg-primary/5" : "border-border")}
                    >
                        <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) lireFichier(f); }} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Choisir l'export des écritures" />
                        {lecture ? <Loader2 className="w-10 h-10 mx-auto text-primary animate-spin" /> : <UploadCloud className="w-10 h-10 mx-auto text-primary" />}
                        <p className="mt-3 font-bold">{fichier ? fichier.name : "Déposez l'export des écritures ici"}</p>
                        <p className="text-xs text-muted-foreground mt-1">Excel (.xlsx, .xls), CSV ou FEC (.txt) · le fichier est lu sur votre poste, rien n&apos;est envoyé avant validation</p>
                    </div>

                    {erreur && (
                        <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-900/20 p-4 text-sm text-rose-800 dark:text-rose-200 flex gap-2">
                            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                            <div>
                                <p>{erreur}</p>
                                <p className="mt-1 text-xs">S&apos;il s&apos;agit d&apos;une balance (sans dates), utilisez plutôt <Link href="/etats-financiers/import" className="underline font-bold">l&apos;import de balance</Link>.</p>
                            </div>
                        </div>
                    )}

                    {resultat && detection?.ok && (
                        <>
                            <div className="apix-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                                <div><p className="text-[11px] font-bold uppercase text-muted-foreground">Format reconnu</p><p className="font-bold">{LIBELLE_SOURCE[detection.source]}</p></div>
                                <div><p className="text-[11px] font-bold uppercase text-muted-foreground">Écritures reprises</p><p className="font-bold tabular-nums">{resultat.nbEcritures.toLocaleString("fr-FR")}</p>{resultat.nbEcrituresHorsPeriode > 0 && <p className="text-xs text-muted-foreground">{resultat.nbEcrituresHorsPeriode.toLocaleString("fr-FR")} après {periode}, exclues</p>}</div>
                                <div><p className="text-[11px] font-bold uppercase text-muted-foreground">Période couverte</p><p className="font-bold">{dateFr(resultat.premiereDate)} → {dateFr(resultat.derniereDate)}</p></div>
                                <div><p className="text-[11px] font-bold uppercase text-muted-foreground">Journaux</p><p className="font-bold truncate" title={resultat.journaux.join(", ")}>{resultat.journaux.length ? resultat.journaux.join(", ") : "—"}</p></div>
                            </div>

                            {(resultat.rejets.length > 0 || resultat.piecesDesequilibrees.length > 0) && (
                                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-4 text-sm text-amber-800 dark:text-amber-200 space-y-3">
                                    {resultat.rejets.length > 0 && (
                                        <div>
                                            <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {resultat.rejets.length} ligne{resultat.rejets.length > 1 ? "s" : ""} non reprise{resultat.rejets.length > 1 ? "s" : ""}</p>
                                            <ul className="mt-1 list-disc pl-5 space-y-0.5 max-h-36 overflow-auto">{resultat.rejets.map((r, i) => <li key={i}>{r}</li>)}</ul>
                                        </div>
                                    )}
                                    {resultat.piecesDesequilibrees.length > 0 && (
                                        <div>
                                            <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {resultat.piecesDesequilibrees.length} pièce{resultat.piecesDesequilibrees.length > 1 ? "s" : ""} déséquilibrée{resultat.piecesDesequilibrees.length > 1 ? "s" : ""} dans le logiciel d&apos;origine</p>
                                            <ul className="mt-1 list-disc pl-5 space-y-0.5 max-h-36 overflow-auto">{resultat.piecesDesequilibrees.map((p, i) => <li key={i}>{p.piece} : écart {fcfa(p.ecart)}</li>)}</ul>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="apix-card overflow-hidden">
                                <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="font-bold">Balance reconstituée au {periode} — {resultat.lignes.length} comptes</p>
                                        <p className="text-xs text-muted-foreground">Total débit {fcfa(resultat.totalDebit)} · total crédit {fcfa(resultat.totalCredit)}</p>
                                    </div>
                                    <span className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold", equilibree ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>
                                        {equilibree ? <><CheckCircle2 className="w-3.5 h-3.5" /> Équilibrée</> : <><AlertTriangle className="w-3.5 h-3.5" /> Écart {fcfa(resultat.totalDebit - resultat.totalCredit)}</>}
                                    </span>
                                </div>
                                <div className="overflow-x-auto max-h-96">
                                    <table className="apix-table w-full text-sm">
                                        <thead><tr><th className="text-left">Compte</th><th className="text-left">Intitulé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde</th></tr></thead>
                                        <tbody>
                                            {resultat.lignes.slice(0, 400).map((l) => {
                                                const solde = l.debit - l.credit;
                                                return (
                                                    <tr key={l.numero}>
                                                        <td className="font-mono">{l.numero}</td>
                                                        <td>{l.intitule}</td>
                                                        <td className="text-right tabular-nums">{l.debit ? l.debit.toLocaleString("fr-FR") : ""}</td>
                                                        <td className="text-right tabular-nums">{l.credit ? l.credit.toLocaleString("fr-FR") : ""}</td>
                                                        <td className={cn("text-right tabular-nums font-bold", solde < 0 && "text-rose-600")}>{solde ? `${Math.abs(solde).toLocaleString("fr-FR")} ${solde > 0 ? "D" : "C"}` : "0"}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                    {resultat.lignes.length > 400 && <p className="p-3 text-xs text-muted-foreground">… et {resultat.lignes.length - 400} autres comptes, tous repris à l&apos;enregistrement.</p>}
                                </div>
                                <div className="p-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                                    {!equilibree && <p className="text-xs text-rose-600">La balance sera enregistrée telle quelle : l&apos;écart restera visible dans les contrôles du bilan.</p>}
                                    <button onClick={enregistrer} disabled={envoi || !clientId || resultat.lignes.length === 0} className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-sm disabled:opacity-50">
                                        {envoi ? "Enregistrement…" : `Reprendre la balance ${periode}`}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                    {enregistre && (
                        <div className="apix-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-emerald-300">
                            <p className="text-sm"><b>Dossier repris :</b> balance {enregistre.periode}, {enregistre.nbLignes} comptes{enregistre.equilibree ? ", équilibrée." : " (déséquilibrée, à contrôler)."}</p>
                            <Link href={`/etats-financiers?clientId=${clientId}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">Voir les états financiers <ArrowRight className="w-4 h-4" /></Link>
                        </div>
                    )}
                </div>

                <aside className="space-y-4">
                    <div className="apix-card p-5">
                        <p className="font-bold flex items-center gap-2"><Repeat2 className="w-4 h-4 text-primary" /> Logiciels pris en charge</p>
                        <ul className="mt-3 space-y-3 text-sm">
                            {SOURCES.map((s) => (
                                <li key={s.nom}>
                                    <p className="font-semibold">{s.nom}</p>
                                    <p className="text-xs text-muted-foreground">{s.export}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="apix-card p-5 text-sm space-y-2">
                        <p className="font-bold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> Contrôles appliqués</p>
                        <ul className="list-disc pl-5 space-y-1 text-muted-foreground text-xs">
                            <li>Chaque ligne illisible est listée avec son numéro, jamais ignorée en silence.</li>
                            <li>Les pièces déséquilibrées du logiciel d&apos;origine sont signalées.</li>
                            <li>La balance repasse par la validation serveur et le journal d&apos;audit, comme un import classique.</li>
                            <li>Une période verrouillée refuse la reprise.</li>
                        </ul>
                    </div>
                </aside>
            </div>
        </div>
    );
}

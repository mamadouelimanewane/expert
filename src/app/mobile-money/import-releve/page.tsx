"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { UploadCloud, CheckCircle2, AlertTriangle, Loader2, Smartphone, FileWarning } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
    detecterColonnes,
    detecterOperateur,
    lireReleve,
    proposerEcritures,
    type Operateur,
    type TransactionMM,
} from "@/lib/mobile-money/releve";

// ─────────────────────────────────────────────────────────────────────────────
// Import d'un relevé Wave / Orange Money.
// Le fichier est lu dans le navigateur ; l'aperçu montre chaque écriture
// proposée avec sa justification avant tout envoi. Les écritures arrivent en
// attente de validation, et les paiements sans pièce forment la liste des
// justificatifs à réclamer au client.
// ─────────────────────────────────────────────────────────────────────────────

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });

export default function ImportReleveMobileMoneyPage() {
    const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
    const [clientId, setClientId] = useState("");
    const [operateur, setOperateur] = useState<Operateur>("WAVE");
    const [fichier, setFichier] = useState<File | null>(null);
    const [transactions, setTransactions] = useState<TransactionMM[]>([]);
    const [rejets, setRejets] = useState<string[]>([]);
    const [erreur, setErreur] = useState("");
    const [lecture, setLecture] = useState(false);
    const [envoi, setEnvoi] = useState(false);
    const [resultat, setResultat] = useState<{ importees: number; doublons: number; ecritures: number; piecesAReclamer: number; parMemoire?: number } | null>(null);

    useEffect(() => {
        fetch("/api/clients?limit=200&isActive=true")
            .then((r) => r.json())
            .then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() }))))
            .catch(() => {});
    }, []);

    const ecritures = useMemo(() => transactions.flatMap((t) => proposerEcritures(t, operateur)), [transactions, operateur]);
    const totaux = useMemo(() => ({
        entrees: transactions.filter((t) => t.sens === "IN").reduce((s, t) => s + t.montant, 0),
        sorties: transactions.filter((t) => t.sens === "OUT").reduce((s, t) => s + t.montant, 0),
        frais: transactions.reduce((s, t) => s + t.frais, 0),
        pieces: ecritures.filter((e) => e.pieceAttendue).length,
    }), [transactions, ecritures]);

    const lireFichier = async (f: File) => {
        setFichier(f); setTransactions([]); setRejets([]); setErreur(""); setResultat(null); setLecture(true);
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
            const lignes: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false, raw: true });
            const iEntete = lignes.slice(0, 30).findIndex((r) => detecterColonnes(r) !== null);
            if (iEntete < 0) { setErreur("En-tête introuvable : le relevé doit comporter au moins une colonne Date et une colonne Montant (ou Débit / Crédit)."); return; }
            const op = detecterOperateur(lignes[iEntete], f.name);
            if (op) setOperateur(op);
            const { transactions: tx, rejets: rj } = lireReleve(lignes.slice(iEntete + 1), detecterColonnes(lignes[iEntete])!, iEntete + 2);
            setTransactions(tx); setRejets(rj);
            if (tx.length === 0) setErreur("Aucune transaction lisible dans ce fichier.");
        } catch {
            setErreur("Fichier illisible. Formats acceptés : .xlsx, .xls, .csv.");
        } finally { setLecture(false); }
    };

    const importer = async () => {
        if (!clientId) { toast.warning("Sélectionnez le dossier client."); return; }
        setEnvoi(true);
        try {
            const r = await fetch("/api/mobile-money/import-releve", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ clientId, operateur, transactions }),
            });
            const d = await r.json();
            if (!r.ok) { toast.error(d.error || "Import refusé"); return; }
            setResultat(d);
            toast.success(`${d.importees} transaction(s) importée(s), ${d.ecritures} écriture(s) proposée(s)`);
        } catch {
            toast.error("Import impossible.");
        } finally { setEnvoi(false); }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="page-title">Import de relevé Wave / Orange Money</h2>
                <p className="page-subtitle">Pour une TPE, le mobile money est le compte bancaire. Déposez l&apos;export du relevé : chaque mouvement devient une écriture proposée, justifiée, à valider — et chaque paiement sans pièce s&apos;ajoute à la liste des justificatifs à réclamer.</p>
            </div>

            <div className="apix-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Dossier client</span>
                    <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm">
                        <option value="">Sélectionner un client…</option>
                        {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                    </select>
                </label>
                <label className="block">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Opérateur</span>
                    <select value={operateur} onChange={(e) => setOperateur(e.target.value as Operateur)} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm">
                        <option value="WAVE">Wave (582100)</option>
                        <option value="ORANGE_MONEY">Orange Money (582200)</option>
                    </select>
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 self-end rounded-lg border-2 border-dashed border-border px-3 py-2.5 text-sm font-semibold hover:border-primary">
                    {lecture ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                    {fichier ? fichier.name : "Choisir le relevé (.xlsx, .csv)"}
                    <input type="file" accept=".xlsx,.xls,.csv,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && lireFichier(e.target.files[0])} />
                </label>
            </div>

            {erreur && <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />{erreur}</div>}

            {transactions.length > 0 && (
                <>
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                        {[
                            ["Transactions", String(transactions.length)],
                            ["Entrées", fcfa(totaux.entrees)],
                            ["Sorties", fcfa(totaux.sorties)],
                            ["Frais opérateur", fcfa(totaux.frais)],
                            ["Pièces à réclamer", String(totaux.pieces)],
                        ].map(([k, v]) => (
                            <div key={k} className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className="mt-1 text-lg font-bold">{v}</div></div>
                        ))}
                    </div>

                    {rejets.length > 0 && (
                        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                            <div className="flex items-center gap-2 font-semibold"><FileWarning className="h-4 w-4" />{rejets.length} ligne(s) non reprise(s) — à saisir à la main</div>
                            <ul className="mt-1 list-disc pl-5">{rejets.slice(0, 10).map((r) => <li key={r}>{r}</li>)}</ul>
                        </div>
                    )}

                    <div className="apix-card overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-left text-[11px] uppercase text-muted-foreground">
                                <tr><th className="p-3">Date</th><th className="p-3">Libellé</th><th className="p-3">Débit</th><th className="p-3">Crédit</th><th className="p-3 text-right">Montant</th><th className="p-3">Justification</th></tr>
                            </thead>
                            <tbody>
                                {ecritures.slice(0, 300).map((e) => (
                                    <tr key={e.reference} className={cn("border-t border-border", e.pieceAttendue && "bg-amber-50/60")}>
                                        <td className="p-3 whitespace-nowrap">{dateFr(e.date)}</td>
                                        <td className="p-3">{e.libelle}</td>
                                        <td className="p-3 whitespace-nowrap font-mono">{e.debit.numero}</td>
                                        <td className="p-3 whitespace-nowrap font-mono">{e.credit.numero}</td>
                                        <td className="p-3 text-right whitespace-nowrap">{fcfa(e.montant)}</td>
                                        <td className="p-3 text-xs text-muted-foreground">{e.justification}{e.pieceAttendue && <span className="ml-1 font-semibold text-amber-700">Pièce à réclamer</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {ecritures.length > 300 && <p className="p-3 text-xs text-muted-foreground">Aperçu limité aux 300 premières écritures ; toutes seront importées.</p>}
                    </div>

                    {resultat ? (
                        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
                            <CheckCircle2 className="h-5 w-5" />
                            {resultat.importees} transaction(s) importée(s){resultat.doublons ? `, ${resultat.doublons} déjà présente(s) ignorée(s)` : ""} · {resultat.ecritures} écriture(s) en attente de validation{resultat.parMemoire ? `, dont ${resultat.parMemoire} déjà imputée(s) grâce à ce que le cabinet a validé` : ""} · {resultat.piecesAReclamer} pièce(s) à réclamer.{" "}<a href="/comptabilite/revue-imputations" className="underline font-semibold">Revoir les écritures</a>
                            <Link href="/comptabilite/tpe-dashboard" className="font-semibold underline">Valider les écritures</Link>
                        </div>
                    ) : (
                        <button onClick={importer} disabled={envoi || !clientId} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">
                            {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
                            Importer {transactions.length} transaction(s) — écritures en attente de validation
                        </button>
                    )}
                </>
            )}
        </div>
    );
}

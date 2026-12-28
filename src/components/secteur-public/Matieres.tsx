"use client";
import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, f, json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";

type Ligne = { id: string; date: string; sens: string; quantite: number; valeurUnitaire: number; valeurSortie: number; soldeQuantite: number; soldeValeur: number; piece: string | null; affectation: string | null };
type Article = { id: string; code: string; designation: string; categorie: string; unite: string; quantite: number; valeur: number; cmup: number; lignes: Ligne[] };
type Inv = { lignes: { id: string; code: string; designation: string; theorique: number; compte: number | null; ecart: number | null; valeurEcart: number | null }[]; ecarts: number; valeurEcarts: number };

// Comptabilité des matières : fiches de stock, entrées, sorties, inventaire.
export function Matieres({ clientId, nom }: { clientId: string; nom: string }) {
  const [d, setD] = useState<{ articles: Article[]; valeurTotale: number } | null>(null);
  const [a, setA] = useState({ code: "", designation: "", categorie: "CONSOMMABLE", unite: "unité" });
  const [m, setM] = useState({ articleId: "", date: new Date().toISOString().slice(0, 10), sens: "ENTREE", quantite: "", valeurUnitaire: "", piece: "", affectation: "" });
  const [fiche, setFiche] = useState<string>("");
  const [comptes, setComptes] = useState<Record<string, string>>({});
  const [inv, setInv] = useState<Inv | null>(null);
  const charger = useCallback(() => json(`/api/secteur-public/matieres?clientId=${clientId}`).then(setD).catch((e) => toast.error(e.message)), [clientId]);
  useEffect(() => { charger(); }, [charger]);
  const poster = async (b: unknown, ok: string) => { try { await json("/api/secteur-public/matieres", { method: "POST", body: JSON.stringify(b) }); toast.success(ok); charger(); return true; } catch (e) { toast.error((e as Error).message); return false; } };
  const ajouterArticle = async () => { if (await poster({ type: "article", clientId, ...a }, "Article créé")) setA({ ...a, code: "", designation: "" }); };
  const ajouterMvt = async () => { if (await poster({ type: "mouvement", ...m, quantite: Number(m.quantite), valeurUnitaire: Number(m.valeurUnitaire) || 0, piece: m.piece || null, affectation: m.affectation || null }, "Mouvement enregistré")) setM({ ...m, quantite: "", valeurUnitaire: "", piece: "", affectation: "" }); };
  const calculerInventaire = async () => { try { setInv(await json("/api/secteur-public/matieres/inventaire", { method: "POST", body: JSON.stringify({ clientId, comptages: Object.fromEntries(Object.entries(comptes).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])) }) })); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;
  const ouverte = d.articles.find((x) => x.id === fiche);
  return (
    <div className="space-y-6">
      <div className="apix-card overflow-x-auto p-5">
        <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Articles et stocks · valeur totale {f(d.valeurTotale)} F</p></div>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Désignation</th><th className="p-2">Catégorie</th><th className="p-2 text-right">Stock</th><th className="p-2 text-right">Coût moyen</th><th className="p-2 text-right">Valeur</th><th className="p-2 text-right">Compté à l'inventaire</th></tr></thead>
          <tbody>{d.articles.map((x) => <tr key={x.id} className={`border-b border-border ${fiche === x.id ? "bg-muted/60" : ""}`}><td className="p-2"><button onClick={() => setFiche(fiche === x.id ? "" : x.id)} className="font-semibold underline">{x.code}</button></td><td className="p-2">{x.designation}</td><td className="p-2">{x.categorie === "DURABLE" ? "Matière durable" : "Consommable"}</td><td className="p-2 text-right">{x.quantite} {x.unite}</td><td className="p-2 text-right">{f(x.cmup)}</td><td className="p-2 text-right">{f(x.valeur)}</td><td className="p-2 text-right"><input value={comptes[x.id] ?? ""} onChange={(e) => setComptes({ ...comptes, [x.id]: e.target.value })} className={`${champ} w-24 py-1 text-right`} /></td></tr>)}</tbody>
        </table>
        {!d.articles.length && <p className="text-sm text-muted-foreground">Aucun article.</p>}
        {d.articles.length > 0 && <button onClick={calculerInventaire} className="mt-3 inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><ClipboardCheck size={13} /> Établir le procès-verbal d'inventaire</button>}
      </div>

      {inv && <div className="apix-card overflow-x-auto p-5">
        <div className="flex items-center justify-between"><p className="font-semibold">Procès-verbal d'inventaire · {nom}</p><button onClick={() => window.print()} className="rounded-lg border border-border px-3 py-1.5 text-xs print:hidden">Imprimer</button></div>
        <p className="mb-2 text-sm">{inv.ecarts} écart(s), valeur nette {f(inv.valeurEcarts)} F.</p>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Désignation</th><th className="p-2 text-right">Théorique</th><th className="p-2 text-right">Compté</th><th className="p-2 text-right">Écart</th><th className="p-2 text-right">Valeur de l'écart</th></tr></thead>
          <tbody>{inv.lignes.map((l) => <tr key={l.id} className="border-b border-border"><td className="p-2">{l.code}</td><td className="p-2">{l.designation}</td><td className="p-2 text-right">{l.theorique}</td><td className="p-2 text-right">{l.compte ?? "non compté"}</td><td className={`p-2 text-right ${l.ecart ? "font-bold text-[#B91C1C]" : ""}`}>{l.ecart ?? "—"}</td><td className="p-2 text-right">{l.valeurEcart === null ? "—" : f(l.valeurEcart)}</td></tr>)}</tbody></table>
        <p className="mt-6 text-xs text-muted-foreground">Signatures : comptable des matières · ordonnateur · commission d'inventaire.</p>
      </div>}

      {ouverte && <div className="apix-card overflow-x-auto p-5">
        <p className="mb-3 font-semibold">Fiche de stock · {ouverte.code} {ouverte.designation}</p>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Pièce</th><th className="p-2">Affectation</th><th className="p-2 text-right">Entrée</th><th className="p-2 text-right">Sortie</th><th className="p-2 text-right">Valeur</th><th className="p-2 text-right">Stock</th><th className="p-2 text-right">Valeur du stock</th></tr></thead>
          <tbody>{ouverte.lignes.map((l, i) => <tr key={l.id ?? i} className="border-b border-border"><td className="p-2">{dateFr(l.date)}</td><td className="p-2">{l.piece ?? "—"}</td><td className="p-2">{l.affectation ?? "—"}</td><td className="p-2 text-right">{l.sens === "ENTREE" ? l.quantite : ""}</td><td className="p-2 text-right">{l.sens === "SORTIE" ? l.quantite : ""}</td><td className="p-2 text-right">{f(l.sens === "ENTREE" ? l.quantite * l.valeurUnitaire : l.valeurSortie)}</td><td className="p-2 text-right">{l.soldeQuantite}</td><td className="p-2 text-right">{f(l.soldeValeur)}</td></tr>)}</tbody></table>
      </div>}

      <div className="grid gap-6 lg:grid-cols-3 print:hidden">
        <div className="apix-card space-y-2 p-5 text-sm">
          <p className="font-semibold">Nouvel article</p>
          <div className="flex gap-2"><input placeholder="Code" value={a.code} onChange={(e) => setA({ ...a, code: e.target.value })} className={`${champ} w-24`} /><input placeholder="Désignation" value={a.designation} onChange={(e) => setA({ ...a, designation: e.target.value })} className={`${champ} flex-1`} /></div>
          <div className="flex gap-2"><select value={a.categorie} onChange={(e) => setA({ ...a, categorie: e.target.value })} className={`${champ} flex-1`}><option value="CONSOMMABLE">Consommable</option><option value="DURABLE">Matière durable</option></select><input placeholder="Unité" value={a.unite} onChange={(e) => setA({ ...a, unite: e.target.value })} className={`${champ} w-28`} /></div>
          <button onClick={ajouterArticle} disabled={!a.code || !a.designation} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Créer</button>
        </div>
        <div className="apix-card space-y-2 p-5 text-sm lg:col-span-2">
          <p className="font-semibold">Entrée ou sortie</p>
          <div className="flex flex-wrap gap-2">
            <select value={m.articleId} onChange={(e) => setM({ ...m, articleId: e.target.value })} className={`${champ} flex-1`}><option value="">Article…</option>{d.articles.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.designation} (stock {x.quantite})</option>)}</select>
            <select value={m.sens} onChange={(e) => setM({ ...m, sens: e.target.value })} className={champ}><option value="ENTREE">Entrée</option><option value="SORTIE">Sortie</option></select>
            <input type="date" value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} className={champ} />
          </div>
          <div className="flex flex-wrap gap-2">
            <input placeholder="Quantité" value={m.quantite} onChange={(e) => setM({ ...m, quantite: e.target.value })} className={`${champ} w-28`} />
            {m.sens === "ENTREE" && <input placeholder="Valeur unitaire (F)" value={m.valeurUnitaire} onChange={(e) => setM({ ...m, valeurUnitaire: e.target.value })} className={`${champ} w-40`} />}
            <input placeholder="Pièce (bon d'entrée, bon de sortie)" value={m.piece} onChange={(e) => setM({ ...m, piece: e.target.value })} className={`${champ} flex-1`} />
            {m.sens === "SORTIE" && <input placeholder="Service bénéficiaire" value={m.affectation} onChange={(e) => setM({ ...m, affectation: e.target.value })} className={`${champ} flex-1`} />}
          </div>
          <p className="text-xs text-muted-foreground">Les sorties sont valorisées au coût moyen pondéré. Une sortie supérieure au stock est refusée.</p>
          <button onClick={ajouterMvt} disabled={!m.articleId || !Number(m.quantite)} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Enregistrer</button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { lignesGuidees, JOURNAL_GUIDE, appliquerModele, type TypeGuide, type LigneModele } from "@/lib/compta/saisie-guidee";
import type { Ligne } from "@/lib/compta/journal";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

export type Preparation = { journal: string; date?: string | null; piece?: string | null; libelle: string; lignes: Ligne[]; documentId?: string | null };
type Tiers = { id: string; code: string; nom: string; compteCollectif: string; delaiPaiementJours: number; actif: boolean };
type Modele = { id: string; nom: string; journal: string; libelle: string; lignes: LigneModele[]; clientId: string | null };
type Piece = { documentId: string; fichier: string; fournisseur: string | null; date: string | null; piece: string | null; journal: string; libelle: string; tiers: { id: string; nom: string } | null; lignes: Ligne[] };

const GUIDES: [TypeGuide, string][] = [["ACHAT", "Facture d'achat"], ["VENTE", "Facture de vente"], ["REGLEMENT_CLIENT", "Encaissement client"], ["REGLEMENT_FOURNISSEUR", "Paiement fournisseur"], ["DEPENSE_CAISSE", "Dépense de caisse"], ["NOTE_DE_FRAIS", "Note de frais (salarié)"], ["EFFET_A_RECEVOIR", "Effet à recevoir (traite client)"], ["REMISE_ESCOMPTE", "Remise d'effet à l'escompte"], ["EFFET_A_PAYER", "Effet à payer (fournisseur)"]];
const GUIDES_EBNL: [TypeGuide, string][] = [["COTISATION", "Cotisation d'adhérent reçue"], ["DON", "Don reçu"], ["SUBVENTION_EXPLOITATION", "Subvention d'exploitation reçue"]];
const GUIDES_GIE: [TypeGuide, string][] = [["CONTRIBUTION_MEMBRES", "Contribution des membres aux charges"]];

export default function SaisieRapide({ structure = "SOCIETE", clientId, comptes, tauxRetenues, tiers, date, lignesCourantes, journalCourant, libelleCourant, signaler, preparer }: { structure?: string; clientId: string; comptes: Record<string, string>; tauxRetenues: Record<string, number>; tiers: Tiers[]; date: string; lignesCourantes: Ligne[]; journalCourant: string; libelleCourant: string; signaler: (m: Message) => void; preparer: (p: Preparation) => void }) {
  const [mode, setMode] = useState<"guide" | "modeles" | "pieces">("guide");
  const [g, setG] = useState({ type: "ACHAT" as TypeGuide, libelle: "", montant: 0, montantEstHT: false, tauxTVA: 18, compteGestion: "", compteTresorerie: "521100", tiersId: "", retenue: "", tvaRetenue: false, escompte: 0, echeanceEffet: "" });
  const [modeles, setModeles] = useState<Modele[]>([]);
  const [modeleId, setModeleId] = useState("");
  const [montantModele, setMontantModele] = useState(0);
  const [nomModele, setNomModele] = useState("");
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  const [abonnements, setAbonnements] = useState<{ id: string; modele: string; montant: number; jour: number; actif: boolean; dernierMois: string | null }[]>([]);
  const [abo, setAbo] = useState({ jour: 1, debut: new Date().toISOString().slice(0, 8) + "01", fin: "" });

  const chargerModeles = useCallback(async () => {
    const [d, a] = await Promise.all([appelApi(`/api/compta/modeles?clientId=${clientId}`, signaler), appelApi(`/api/compta/abonnements?clientId=${clientId}`, signaler)]);
    if (d) setModeles(d.modeles);
    if (a) setAbonnements(a.abonnements);
  }, [clientId, signaler]);
  const actionAbo = async (corps: object, ok: (d: Record<string, unknown>) => string) => {
    const d = await appelApi("/api/compta/abonnements", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (d) { signaler({ ok: true, texte: ok(d) }); void chargerModeles(); }
  };
  const chargerPieces = useCallback(async () => { const d = await appelApi(`/api/compta/pieces-lues?clientId=${clientId}`, signaler); if (d) setPieces(d.pieces); }, [clientId, signaler]);
  useEffect(() => { if (mode === "modeles") void chargerModeles(); if (mode === "pieces") void chargerPieces(); }, [mode, chargerModeles, chargerPieces]);

  const [suggestions, setSuggestions] = useState<{ compte: string; confiance: number; raison: string }[]>([]);
  const guides = structure === "EBNL" ? [...GUIDES_EBNL, ...GUIDES] : structure === "GIE" ? [...GUIDES, ...GUIDES_GIE] : GUIDES;
  const recette = ["COTISATION", "DON", "SUBVENTION_EXPLOITATION", "CONTRIBUTION_MEMBRES"].includes(g.type);
  const effet = g.type === "EFFET_A_RECEVOIR" || g.type === "REMISE_ESCOMPTE" || g.type === "EFFET_A_PAYER";
  const reglement = g.type === "REGLEMENT_CLIENT" || g.type === "REGLEMENT_FOURNISSEUR" || effet || recette;
  useEffect(() => {
    if (reglement || (!g.tiersId && g.libelle.trim().length < 4)) { setSuggestions([]); return; }
    const t = setTimeout(async () => {
      const d = await fetch(`/api/compta/suggestions?clientId=${clientId}&classe=${g.type === "VENTE" ? "7" : "6"}&tiersId=${g.tiersId}&libelle=${encodeURIComponent(g.libelle)}`).then((r) => r.json()).catch(() => null);
      setSuggestions(d?.suggestions ?? []);
    }, 400);
    return () => clearTimeout(t);
  }, [clientId, g.tiersId, g.libelle, g.type, reglement]);
  const famille = g.type === "NOTE_DE_FRAIS" ? "42" : g.type === "VENTE" || g.type === "REGLEMENT_CLIENT" || g.type === "EFFET_A_RECEVOIR" || g.type === "REMISE_ESCOMPTE" ? "41" : "40";
  const t = tiers.find((x) => x.id === g.tiersId);

  const preparerGuide = () => {
    if (!(g.montant > 0)) { signaler({ ok: false, texte: "Saisissez un montant." }); return; }
    const echeance = effet ? g.echeanceEffet || null : t && (g.type === "ACHAT" || g.type === "VENTE") ? new Date(new Date(date).getTime() + t.delaiPaiementJours * 86400000).toISOString().slice(0, 10) : null;
    const libelle = g.libelle || `${guides.find((x) => x[0] === g.type)?.[1] ?? ""}${t ? ` ${t.nom}` : ""}`;
    preparer({ journal: JOURNAL_GUIDE[g.type], libelle, lignes: lignesGuidees({ ...g, comptes, retenue: g.type === "ACHAT" && g.retenue ? { type: g.retenue, taux: tauxRetenues[g.retenue] ?? 0 } : null, tvaRetenueParClient: g.type === "REGLEMENT_CLIENT" && g.tvaRetenue, libelle, tauxTVA: reglement && !g.tvaRetenue ? 0 : g.tauxTVA, compteGestion: g.compteGestion || undefined, tiers: t ? { id: t.id, compteCollectif: t.compteCollectif } : null, echeance }) });
  };
  const preparerModele = () => {
    const m = modeles.find((x) => x.id === modeleId);
    if (!m || !(montantModele > 0)) { signaler({ ok: false, texte: "Choisissez un modèle et un montant." }); return; }
    preparer({ journal: m.journal, libelle: m.libelle, lignes: appliquerModele(m.lignes, montantModele) });
  };
  const enregistrerModele = async (commun: boolean) => {
    const lignes = lignesCourantes.filter((l) => l.compte && (l.debit || l.credit));
    if (lignes.length < 2 || !nomModele.trim()) { signaler({ ok: false, texte: "Donnez un nom et saisissez d'abord une écriture d'au moins deux lignes." }); return; }
    const d = await appelApi("/api/compta/modeles", signaler, { method: "POST", body: JSON.stringify({ clientId: commun ? null : clientId, nom: nomModele, journal: journalCourant, libelle: libelleCourant || nomModele, lignes: lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })) }) });
    if (d) { signaler({ ok: true, texte: `Modèle « ${nomModele} » enregistré.` }); setNomModele(""); void chargerModeles(); }
  };

  const onglet = (v: typeof mode, l: string) => <button onClick={() => setMode(v)} className={`px-2 py-1 text-xs rounded ${mode === v ? "bg-emerald-600 text-white" : "border border-slate-300"}`}>{l}</button>;
  return (
    <div className="rounded border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
      <div className="flex gap-2 items-center"><span className="text-sm font-semibold mr-2">Saisie rapide</span>{onglet("guide", "Saisie guidée")}{onglet("modeles", "Modèles")}{onglet("pieces", "Pièces lues")}<span className="ml-auto text-xs text-slate-500">Ctrl+Entrée valider · Ctrl+S brouillon · Ctrl+L nouvelle ligne · « = » dans un montant : solde</span></div>

      {mode === "guide" && (
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <label>Opération<br /><select className={champ} value={g.type} onChange={(e) => setG({ ...g, type: e.target.value as TypeGuide, tiersId: "" })}>{guides.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          {g.type !== "DEPENSE_CAISSE" && <label>Tiers<br /><select className={`${champ} max-w-48`} value={g.tiersId} onChange={(e) => setG({ ...g, tiersId: e.target.value })}><option value="">— sans tiers —</option>{tiers.filter((x) => x.actif && x.compteCollectif.startsWith(famille)).map((x) => <option key={x.id} value={x.id}>{x.code} {x.nom}</option>)}</select></label>}
          <label>Montant {reglement ? "" : g.montantEstHT ? "HT" : "TTC"}<br /><input type="number" min={0} className={`${champ} w-32`} value={g.montant || ""} onChange={(e) => setG({ ...g, montant: Number(e.target.value) })} /></label>
          {!reglement && <>
            <label className="flex items-center gap-1 pb-1"><input type="checkbox" checked={g.montantEstHT} onChange={(e) => setG({ ...g, montantEstHT: e.target.checked })} />HT</label>
            <label>TVA<br /><select className={champ} value={g.tauxTVA} onChange={(e) => setG({ ...g, tauxTVA: Number(e.target.value) })}>{[18, 10, 0].map((x) => <option key={x} value={x}>{x} %</option>)}</select></label>
            <label>Compte {g.type === "VENTE" ? "de produit" : "de charge"}<br /><input className={`${champ} w-24`} placeholder={g.type === "VENTE" ? comptes.ventes ?? "701100" : g.type === "NOTE_DE_FRAIS" ? "625100" : g.type === "DEPENSE_CAISSE" ? comptes.depenseCaisse ?? "605100" : comptes.achats ?? "601100"} value={g.compteGestion} onChange={(e) => setG({ ...g, compteGestion: e.target.value.replace(/\D/g, "") })} /></label>
          </>}
          {g.type === "ACHAT" && <label>Retenue à la source<br /><select className={champ} value={g.retenue} onChange={(e) => setG({ ...g, retenue: e.target.value })}><option value="">Aucune</option>{Object.entries(tauxRetenues).map(([k, v]) => <option key={k} value={k}>{k === "BRS" ? "BRS" : k === "LOYER" ? "Loyer" : "Non-résident"} {v} %</option>)}</select></label>}
          {g.type === "REGLEMENT_CLIENT" && <label className="flex items-center gap-1 pb-1"><input type="checkbox" checked={g.tvaRetenue} onChange={(e) => setG({ ...g, tvaRetenue: e.target.checked })} />TVA retenue par le client (montant = facture TTC)</label>}
          {(g.type === "REGLEMENT_CLIENT" || g.type === "REGLEMENT_FOURNISSEUR" || g.type === "REMISE_ESCOMPTE") && <label>{g.type === "REMISE_ESCOMPTE" ? "Agios retenus" : "Escompte de règlement"}<br /><input type="number" min={0} className={`${champ} w-24`} value={g.escompte || ""} onChange={(e) => setG({ ...g, escompte: Number(e.target.value) })} /></label>}
          {(g.type === "EFFET_A_RECEVOIR" || g.type === "EFFET_A_PAYER") && <label>Échéance de l&apos;effet<br /><input type="date" className={champ} value={g.echeanceEffet} onChange={(e) => setG({ ...g, echeanceEffet: e.target.value })} /></label>}
          {(g.type === "REGLEMENT_CLIENT" || g.type === "REGLEMENT_FOURNISSEUR" || g.type === "REMISE_ESCOMPTE" || g.type === "DEPENSE_CAISSE" || recette) && <label>Trésorerie<br /><select className={champ} value={g.compteTresorerie} onChange={(e) => setG({ ...g, compteTresorerie: e.target.value })}><option value="521100">521100 Banque</option><option value="571100">571100 Caisse</option><option value="585100">585100 Virement interne</option></select></label>}
          <label className="flex-1 min-w-40">Libellé<br /><input className={`${champ} w-full`} value={g.libelle} onChange={(e) => setG({ ...g, libelle: e.target.value })} /></label>
          <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={preparerGuide}>Préparer l&apos;écriture</button>
          {suggestions.length > 0 && <div className="w-full text-xs text-slate-600">Compte proposé : {suggestions.map((x) => <button key={x.compte} className={`ml-1 underline ${g.compteGestion === x.compte ? "font-bold text-emerald-700" : ""}`} title={x.raison} onClick={() => setG({ ...g, compteGestion: x.compte })}>{x.compte} ({x.confiance} %)</button>)} <span className="text-slate-400">— appris des écritures validées du dossier</span></div>}
        </div>
      )}

      {mode === "modeles" && (
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-2 items-end">
            <label>Modèle<br /><select className={champ} value={modeleId} onChange={(e) => setModeleId(e.target.value)}><option value="">—</option>{modeles.map((m) => <option key={m.id} value={m.id}>{m.nom}{m.clientId ? "" : " (cabinet)"}</option>)}</select></label>
            <label>Montant<br /><input type="number" className={`${champ} w-32`} value={montantModele || ""} onChange={(e) => setMontantModele(Number(e.target.value))} /></label>
            <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={preparerModele}>Appliquer</button>
            {modeleId && <button className="text-xs underline text-red-600" onClick={async () => { if ((await confirmer("Supprimer ce modèle ?")) && await appelApi(`/api/compta/modeles?id=${modeleId}`, signaler, { method: "DELETE" })) { setModeleId(""); void chargerModeles(); } }}>Supprimer</button>}
          </div>
          {modeleId && (
            <div className="flex flex-wrap gap-2 items-end">
              <span className="text-xs text-slate-600 pb-1">Abonnement mensuel de ce modèle au montant indiqué :</span>
              <label>Jour<br /><input type="number" min={1} max={31} className={`${champ} w-16`} value={abo.jour} onChange={(e) => setAbo({ ...abo, jour: Number(e.target.value) })} /></label>
              <label>Début<br /><input type="date" className={champ} value={abo.debut} onChange={(e) => setAbo({ ...abo, debut: e.target.value })} /></label>
              <label>Fin (facultatif)<br /><input type="date" className={champ} value={abo.fin} onChange={(e) => setAbo({ ...abo, fin: e.target.value })} /></label>
              <button disabled={!(montantModele > 0)} className="px-3 py-1.5 rounded border border-emerald-600 text-emerald-700 disabled:opacity-50" onClick={() => actionAbo({ action: "creer", modeleId, montant: montantModele, jour: abo.jour, debut: abo.debut, fin: abo.fin || null }, () => "Abonnement créé : les écritures seront générées en brouillon chaque mois.")}>Créer l&apos;abonnement</button>
            </div>
          )}
          {abonnements.length > 0 && (
            <div className="text-xs space-y-1">
              <div className="flex gap-2 items-center"><strong>Abonnements</strong><button className="underline text-emerald-700" onClick={() => actionAbo({ action: "generer" }, (d) => `${d.creees} écriture(s) d'abonnement générée(s) en brouillon.${(d.erreurs as string[]).length ? " " + (d.erreurs as string[]).join(" ; ") : ""}`)}>Générer les écritures échues</button></div>
              {abonnements.map((a) => <div key={a.id} className={a.actif ? "" : "text-slate-400"}>{a.modele} — {fmt(a.montant)} le {a.jour} du mois · dernier mois généré : {a.dernierMois ?? "aucun"} · <button className="underline" onClick={() => actionAbo({ action: "basculer", id: a.id }, () => (a.actif ? "Abonnement suspendu." : "Abonnement réactivé."))}>{a.actif ? "suspendre" : "réactiver"}</button></div>)}
            </div>
          )}
          <div className="flex flex-wrap gap-2 items-end">
            <label>Enregistrer l&apos;écriture en cours comme modèle<br /><input className={champ} placeholder="Loyer mensuel" value={nomModele} onChange={(e) => setNomModele(e.target.value)} /></label>
            <button className="px-3 py-1.5 rounded border border-slate-300" onClick={() => enregistrerModele(false)}>Pour ce dossier</button>
            <button className="px-3 py-1.5 rounded border border-slate-300" onClick={() => enregistrerModele(true)}>Pour tout le cabinet</button>
          </div>
        </div>
      )}

      {mode === "pieces" && (
        <div className="text-sm">
          {pieces === null ? <LoadingState /> : !pieces.length ? <p className="text-slate-500">Aucune pièce lue en attente : déposez les factures dans les documents du dossier, la lecture automatique les prépare.</p> : (
            <table className="w-full text-xs">
              <tbody>
                {pieces.map((p) => (
                  <tr key={p.documentId} className="border-t border-slate-100">
                    <td>{p.date}</td><td>{p.fournisseur ?? p.fichier}</td><td>{p.piece}</td><td>{p.tiers ? p.tiers.nom : <span className="text-amber-700">tiers à choisir</span>}</td>
                    <td className="text-right">{fmt(p.lignes.reduce((s, l) => s + l.debit, 0))}</td>
                    <td><button className="underline text-emerald-700" onClick={() => preparer({ journal: p.journal, date: p.date, piece: p.piece, libelle: p.libelle, lignes: p.lignes, documentId: p.documentId })}>Préparer</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { intituleCompte } from "@/lib/compta/plan";

type Client = { id: string; name: string };
type Journal = { code: string; libelle: string };
type Ligne = { id?: string; compte: string; libelle?: string; debit: number; credit: number; lettrage?: string | null; validee?: boolean };
type Ecriture = { id: string; journal: string; numero: number | null; date: string; periode: string; piece: string | null; libelle: string; statut: string; origine: string; lignes: Ligne[] };
type Verrou = { periode: string; cloture: boolean };
type LigneBal = { compte: string; intitule: string; debit: number; credit: number; soldeDebiteur: number; soldeCrediteur: number };

const ONGLETS = ["Saisie", "Écritures", "Grand livre & lettrage", "Balance", "Périodes & clôture", "Export & reprise"] as const;
const fmt = (n: number) => (n ? n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : "");
const vide = (): Ligne => ({ compte: "", libelle: "", debit: 0, credit: 0 });

export default function JournalComptablePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]>("Saisie");
  const [journaux, setJournaux] = useState<Journal[]>([]);
  const [verrous, setVerrous] = useState<Verrou[]>([]);
  const [ecritures, setEcritures] = useState<Ecriture[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  // Saisie
  const [enEdition, setEnEdition] = useState<string | null>(null);
  const [journal, setJournal] = useState("OD");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [piece, setPiece] = useState("");
  const [libelle, setLibelle] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([vide(), vide()]);

  // États
  const [compteGL, setCompteGL] = useState("");
  const [grandLivre, setGrandLivre] = useState<{ intitule: string; lignes: (Ligne & { id: string; date: string; journal?: string; numero?: number; piece?: string; solde: number })[] } | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [bal, setBal] = useState<{ lignes: LigneBal[]; totaux: Omit<LigneBal, "compte" | "intitule"> } | null>(null);
  const [resultat, setResultat] = useState<number | null>(null);
  const [brouillard, setBrouillard] = useState(false);
  const [periodeReprise, setPeriodeReprise] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(l[0].id); }).catch(() => {});
  }, []);

  const appel = useCallback(async (url: string, init?: RequestInit) => {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setMessage({ ok: false, texte: d.error ?? "Erreur." });
    return r.ok ? d : null;
  }, []);

  const charger = useCallback(async () => {
    if (!clientId) return;
    const [j, e] = await Promise.all([appel(`/api/compta/journaux?clientId=${clientId}`), appel(`/api/compta/ecritures?clientId=${clientId}&exercice=${exercice}`)]);
    if (j) { setJournaux(j.journaux); setVerrous(j.verrous); }
    if (e) setEcritures(e.ecritures);
  }, [clientId, exercice, appel]);
  useEffect(() => { void charger(); }, [charger]);

  const chargerEtats = useCallback(async (compte = compteGL) => {
    if (!clientId) return;
    const d = await appel(`/api/compta/etats?clientId=${clientId}&exercice=${exercice}${brouillard ? "&brouillard=1" : ""}${compte ? `&compte=${encodeURIComponent(compte)}` : ""}`);
    if (d) { setBal(d.balance); setResultat(d.resultat); setGrandLivre(d.grandLivre); setSelection([]); }
  }, [clientId, exercice, brouillard, compteGL, appel]);
  useEffect(() => { if (onglet === "Balance" || onglet === "Grand livre & lettrage") void chargerEtats(); }, [onglet, chargerEtats]);

  const totD = useMemo(() => lignes.reduce((s, l) => s + (Number(l.debit) || 0), 0), [lignes]);
  const totC = useMemo(() => lignes.reduce((s, l) => s + (Number(l.credit) || 0), 0), [lignes]);
  const ecart = Math.round((totD - totC) * 100) / 100;

  const reinitialiser = () => { setEnEdition(null); setPiece(""); setLibelle(""); setLignes([vide(), vide()]); };

  const enregistrer = async (valider: boolean) => {
    setMessage(null);
    const corps = { clientId, journal, date, piece: piece || null, libelle, lignes: lignes.filter((l) => l.compte || l.debit || l.credit).map((l) => ({ ...l, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })) };
    const d = enEdition
      ? await appel(`/api/compta/ecritures/${enEdition}`, { method: "PATCH", body: JSON.stringify(corps) })
      : await appel("/api/compta/ecritures", { method: "POST", body: JSON.stringify({ ...corps, valider }) });
    if (!d) return;
    if (enEdition && valider && !(await appel(`/api/compta/ecritures/${enEdition}`, { method: "POST", body: JSON.stringify({ action: "valider" }) }))) return;
    setMessage({ ok: true, texte: valider ? "Écriture validée et numérotée." : "Brouillon enregistré." });
    reinitialiser(); void charger();
  };

  const editer = (e: Ecriture) => {
    setEnEdition(e.id); setJournal(e.journal); setDate(e.date.slice(0, 10)); setPiece(e.piece ?? ""); setLibelle(e.libelle);
    setLignes(e.lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, debit: l.debit, credit: l.credit }))); setOnglet("Saisie");
  };

  const action = async (e: Ecriture, a: "valider" | "contrepasser" | "supprimer") => {
    if (a === "contrepasser" && !confirm("Créer l'écriture inverse, datée d'aujourd'hui ?")) return;
    if (a === "supprimer" && !confirm("Supprimer ce brouillon ?")) return;
    const d = a === "supprimer" ? await appel(`/api/compta/ecritures/${e.id}`, { method: "DELETE" }) : await appel(`/api/compta/ecritures/${e.id}`, { method: "POST", body: JSON.stringify({ action: a }) });
    if (d) { setMessage({ ok: true, texte: a === "valider" ? `Validée sous le numéro ${e.journal}${d.numero}.` : a === "contrepasser" ? "Contrepassation créée et validée." : "Brouillon supprimé." }); void charger(); }
  };

  const lettrer = async () => {
    const d = await appel("/api/compta/lettrage", { method: "POST", body: JSON.stringify({ clientId, ligneIds: selection }) });
    if (d) { setMessage({ ok: true, texte: `Lettrage ${d.code} posé.` }); void chargerEtats(); }
  };
  const delettrer = async (compte: string, code: string) => {
    const d = await appel(`/api/compta/lettrage?clientId=${clientId}&compte=${encodeURIComponent(compte)}&code=${code}`, { method: "DELETE" });
    if (d) void chargerEtats();
  };

  const verrou = async (periode: string, verrouiller: boolean) => {
    const d = await appel("/api/compta/periodes", { method: "POST", body: JSON.stringify({ clientId, periode, verrouiller }) });
    if (d) void charger();
  };
  const cloturer = async () => {
    if (!confirm(`Clôturer l'exercice ${exercice} ? Les douze mois seront verrouillés définitivement et les à-nouveaux générés au 1er janvier ${exercice + 1}.`)) return;
    const d = await appel("/api/compta/cloture", { method: "POST", body: JSON.stringify({ clientId, exercice }) });
    if (d) { setMessage({ ok: true, texte: `Exercice clôturé. Résultat : ${fmt(d.resultat) || 0} FCFA ; ${d.lignesANouveaux} ligne(s) d'à-nouveaux.` }); void charger(); }
  };
  const reprendre = async () => {
    const d = await appel("/api/compta/reprise", { method: "POST", body: JSON.stringify({ clientId, periode: periodeReprise }) });
    if (d) { setMessage({ ok: d.erreurs.length === 0, texte: `${d.reprises} écriture(s) reprise(s) en brouillon dans le journal OD.${d.erreurs.length ? " Anomalies : " + d.erreurs.join(" ; ") : ""}` }); void charger(); }
  };

  const brouillons = ecritures.filter((e) => e.statut === "BROUILLON").length;
  const mois = Array.from({ length: 12 }, (_, i) => `${exercice}-${String(i + 1).padStart(2, "0")}`);
  const champ = "border border-slate-300 rounded px-2 py-1 text-sm";

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Journal comptable</h1>
        <p className="text-sm text-slate-600">Saisie en partie double, validation numérotée et intangible, contrepassation, lettrage, balance, verrouillage des périodes, clôture avec à-nouveaux et fichier des écritures.</p>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm">Dossier<br />
          <select className={champ} value={clientId} onChange={(e) => setClientId(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="text-sm">Exercice<br />
          <input type="number" className={`${champ} w-24`} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} />
        </label>
        {brouillons > 0 && <span className="text-xs bg-amber-100 text-amber-800 rounded px-2 py-1">{brouillons} brouillon(s) à valider</span>}
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {ONGLETS.map((o) => <button key={o} onClick={() => setOnglet(o)} className={`px-3 py-2 text-sm ${onglet === o ? "border-b-2 border-emerald-600 font-semibold text-emerald-700" : "text-slate-600"}`}>{o}</button>)}
      </div>

      {message && <div className={`text-sm rounded px-3 py-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</div>}
      {!clientId && <p className="text-sm text-slate-500">Créez d&apos;abord un dossier client.</p>}

      {clientId && onglet === "Saisie" && (
        <div className="space-y-3">
          {enEdition && <p className="text-sm text-amber-700">Modification d&apos;un brouillon. <button className="underline" onClick={reinitialiser}>Annuler</button></p>}
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">Journal<br /><select className={champ} value={journal} onChange={(e) => setJournal(e.target.value)}>{journaux.map((j) => <option key={j.code} value={j.code}>{j.code} — {j.libelle}</option>)}</select></label>
            <label className="text-sm">Date<br /><input type="date" className={champ} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="text-sm">Pièce<br /><input className={champ} value={piece} onChange={(e) => setPiece(e.target.value)} placeholder="FA-0012" /></label>
            <label className="text-sm flex-1 min-w-64">Libellé<br /><input className={`${champ} w-full`} value={libelle} onChange={(e) => setLibelle(e.target.value)} /></label>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé</th><th>Libellé de ligne</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th /></tr></thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i}>
                  <td><input className={`${champ} w-28`} value={l.compte} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, compte: e.target.value.replace(/\s/g, "") } : x))} /></td>
                  <td className="text-xs text-slate-500">{intituleCompte(l.compte)}</td>
                  <td><input className={`${champ} w-full`} value={l.libelle} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, libelle: e.target.value } : x))} /></td>
                  <td><input type="number" min={0} className={`${champ} w-32 text-right`} value={l.debit || ""} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, debit: Number(e.target.value), credit: 0 } : x))} /></td>
                  <td><input type="number" min={0} className={`${champ} w-32 text-right`} value={l.credit || ""} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, credit: Number(e.target.value), debit: 0 } : x))} /></td>
                  <td>{lignes.length > 2 && <button className="text-red-600 text-xs" onClick={() => setLignes(lignes.filter((_, k) => k !== i))}>Retirer</button>}</td>
                </tr>
              ))}
              <tr className="font-semibold"><td colSpan={3}><button className="text-emerald-700 text-xs" onClick={() => setLignes([...lignes, { ...vide(), debit: ecart < 0 ? -ecart : 0, credit: ecart > 0 ? ecart : 0 }])}>+ Ajouter une ligne (solde proposé)</button></td><td className="text-right">{fmt(totD)}</td><td className="text-right">{fmt(totC)}</td><td /></tr>
            </tbody>
          </table>
          <p className={`text-sm ${ecart ? "text-red-700" : "text-emerald-700"}`}>{ecart ? `Écart débit − crédit : ${fmt(ecart)}` : "Écriture équilibrée."}</p>
          <div className="flex gap-2">
            <button className="px-3 py-2 rounded border border-slate-300 text-sm" onClick={() => enregistrer(false)}>Enregistrer en brouillon</button>
            <button className="px-3 py-2 rounded bg-emerald-600 text-white text-sm disabled:opacity-50" disabled={!!ecart} onClick={() => enregistrer(true)}>Valider</button>
          </div>
          <p className="text-xs text-slate-500">Une écriture validée reçoit un numéro continu par journal et par exercice ; elle ne se modifie ni ne se supprime plus : on la contrepasse.</p>
        </div>
      )}

      {clientId && onglet === "Écritures" && (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th>N°</th><th>Date</th><th>Pièce</th><th>Libellé</th><th>Comptes</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {ecritures.map((e) => (
              <tr key={e.id} className="border-t border-slate-100 align-top">
                <td>{e.journal}{e.numero ?? ""}</td><td>{e.date.slice(0, 10)}</td><td>{e.piece}</td><td>{e.libelle}{e.origine !== "SAISIE" && <span className="ml-1 text-xs text-slate-400">({e.origine.toLowerCase().replace("_", "-")})</span>}</td>
                <td className="text-xs">{e.lignes.map((l) => l.compte).join(", ")}</td>
                <td className="text-right">{fmt(e.lignes.reduce((s, l) => s + l.debit, 0))}</td>
                <td>{e.statut === "VALIDEE" ? <span className="text-emerald-700">Validée</span> : <span className="text-amber-700">Brouillon</span>}</td>
                <td className="space-x-2 text-xs whitespace-nowrap">
                  {e.statut === "BROUILLON" ? <><button className="underline" onClick={() => editer(e)}>Modifier</button><button className="underline text-emerald-700" onClick={() => action(e, "valider")}>Valider</button><button className="underline text-red-600" onClick={() => action(e, "supprimer")}>Supprimer</button></> : e.origine !== "A_NOUVEAUX" && <button className="underline" onClick={() => action(e, "contrepasser")}>Contrepasser</button>}
                </td>
              </tr>
            ))}
            {!ecritures.length && <tr><td colSpan={8} className="text-slate-500 py-4">Aucune écriture sur l&apos;exercice.</td></tr>}
          </tbody>
        </table>
      )}

      {clientId && onglet === "Grand livre & lettrage" && (
        <div className="space-y-3">
          <div className="flex gap-2 items-end">
            <label className="text-sm">Compte ou racine<br /><input className={champ} value={compteGL} onChange={(e) => setCompteGL(e.target.value)} placeholder="401 ou 4011001" /></label>
            <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => chargerEtats(compteGL)}>Afficher</button>
            {selection.length >= 2 && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={lettrer}>Lettrer la sélection ({selection.length})</button>}
          </div>
          {grandLivre && (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th /><th>Date</th><th>Pièce</th><th>Compte</th><th>Libellé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde</th><th>Lettrage</th></tr></thead>
              <tbody>
                {grandLivre.lignes.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td>{!l.lettrage && l.validee && <input type="checkbox" checked={selection.includes(l.id)} onChange={(e) => setSelection(e.target.checked ? [...selection, l.id] : selection.filter((x) => x !== l.id))} />}</td>
                    <td>{String(l.date).slice(0, 10)}</td><td>{l.journal}{l.numero ?? ""} {l.piece}</td><td>{l.compte}</td><td>{l.libelle}</td>
                    <td className="text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td><td className="text-right">{fmt(l.solde) || "0"}</td>
                    <td>{l.lettrage && <button title="Délettrer" className="text-xs underline" onClick={() => delettrer(l.compte, l.lettrage!)}>{l.lettrage}</button>}</td>
                  </tr>
                ))}
                {!grandLivre.lignes.length && <tr><td colSpan={9} className="text-slate-500 py-4">Aucun mouvement.</td></tr>}
              </tbody>
            </table>
          )}
          <p className="text-xs text-slate-500">Le lettrage porte sur des lignes validées d&apos;un même compte dont le total débit égale le total crédit.</p>
        </div>
      )}

      {clientId && onglet === "Balance" && bal && (
        <div className="space-y-2">
          <label className="text-sm"><input type="checkbox" checked={brouillard} onChange={(e) => setBrouillard(e.target.checked)} /> Inclure les brouillons (balance provisoire)</label>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde débiteur</th><th className="text-right">Solde créditeur</th></tr></thead>
            <tbody>
              {bal.lignes.map((l) => <tr key={l.compte} className="border-t border-slate-100"><td><button className="underline" onClick={() => { setCompteGL(l.compte); setOnglet("Grand livre & lettrage"); void chargerEtats(l.compte); }}>{l.compte}</button></td><td>{l.intitule}</td><td className="text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td><td className="text-right">{fmt(l.soldeDebiteur)}</td><td className="text-right">{fmt(l.soldeCrediteur)}</td></tr>)}
              <tr className="font-semibold border-t-2 border-slate-300"><td colSpan={2}>Totaux</td><td className="text-right">{fmt(bal.totaux.debit)}</td><td className="text-right">{fmt(bal.totaux.credit)}</td><td className="text-right">{fmt(bal.totaux.soldeDebiteur)}</td><td className="text-right">{fmt(bal.totaux.soldeCrediteur)}</td></tr>
            </tbody>
          </table>
          {resultat !== null && <p className="text-sm">Résultat de l&apos;exercice (classes 6 à 8) : <strong>{fmt(resultat) || "0"} FCFA</strong> {resultat >= 0 ? "(bénéfice)" : "(perte)"}</p>}
        </div>
      )}

      {clientId && onglet === "Périodes & clôture" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {mois.map((m) => {
              const v = verrous.find((x) => x.periode === m);
              return (
                <div key={m} className={`rounded border p-2 text-sm ${v ? "bg-slate-100 border-slate-300" : "border-emerald-200"}`}>
                  <div className="font-medium">{m}</div>
                  <div className="text-xs text-slate-500">{v ? (v.cloture ? "Clôturé" : "Verrouillé") : "Ouvert"}</div>
                  {!v?.cloture && <button className="text-xs underline mt-1" onClick={() => verrou(m, !v)}>{v ? "Rouvrir" : "Verrouiller"}</button>}
                </div>
              );
            })}
          </div>
          <button className="px-3 py-2 rounded bg-red-700 text-white text-sm" onClick={cloturer}>Clôturer l&apos;exercice {exercice}</button>
          <p className="text-xs text-slate-500">La clôture exige que toutes les écritures soient validées. Elle verrouille définitivement les douze mois et reporte les comptes de bilan (classes 1 à 5) au 1er janvier suivant dans le journal AN, résultat en 131 ou 139. Seul un administrateur peut rouvrir une période verrouillée non clôturée.</p>
        </div>
      )}

      {clientId && onglet === "Export & reprise" && (
        <div className="space-y-4">
          <div>
            <a className="inline-block px-3 py-2 rounded bg-slate-800 text-white text-sm" href={`/api/compta/export?clientId=${clientId}&exercice=${exercice}`}>Télécharger le fichier des écritures {exercice} (CSV)</a>
            <p className="text-xs text-slate-500 mt-1">Écritures validées uniquement, colonnes du format FEC (journal, numéro, dates, compte, pièce, montants, lettrage, date de validation).</p>
          </div>
          <div className="flex gap-2 items-end">
            <label className="text-sm">Mois<br /><input type="month" className={champ} value={periodeReprise} onChange={(e) => setPeriodeReprise(e.target.value)} /></label>
            <button className="px-3 py-1.5 rounded border border-slate-300 text-sm" onClick={reprendre}>Reprendre les écritures simplifiées approuvées</button>
          </div>
          <p className="text-xs text-slate-500">Les écritures approuvées dans la tenue simplifiée (pièces, mobile money, TPE) du mois deviennent des brouillons du journal OD, à réviser puis valider. Une écriture n&apos;est jamais reprise deux fois.</p>
        </div>
      )}
    </div>
  );
}

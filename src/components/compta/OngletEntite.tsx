"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";

type LigneEtat = { ref: string; libelle: string; brut?: number; amort?: number; net: number; total: boolean };
type Ebnl = { vide?: boolean; bilan: { actif: LigneEtat[]; passif: LigneEtat[]; ecart: number }; compteResultat: LigneEtat[]; tft: { lignes: { ref: string; libelle: string; montant: number; total: boolean }[]; ecart: number }; smt: { ressources: number; seuil: number; eligible: boolean }; registreDons: { nombre: number; total: number; comptabilises: number }; projets: number };
type Gie = { resultat: number; membres: { id: string; nom: string; quotePart: number; ninea: string | null }[]; repartition: { lignes: { nom: string; quotePart: number; montant: number }[]; controle: { ok: boolean; message: string } }; optionIS: boolean; entite: { nom: string; ninea: string | null; adresse: string | null }; ecriture: { statut: string } | null };
const STRUCTURES: [string, string][] = [["SOCIETE", "Société ou entreprise (SYSCOHADA)"], ["EBNL", "ONG, association ou fondation (SYCEBNL)"], ["GIE", "Groupement d'intérêt économique"]];

/** Nature de l'entité et comptabilités particulières : SYCEBNL pour les ONG et associations, répartition du résultat pour les GIE. */
export default function OngletEntite({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [structure, setStructure] = useState<string>("SOCIETE");
  const [choisie, setChoisie] = useState<string | null>(null);
  const [ebnl, setEbnl] = useState<Ebnl | null>(null);
  const [gie, setGie] = useState<Gie | null>(null);
  const [dateRep, setDateRep] = useState(`${exercice + 1}-06-30`);
  const charger = useCallback(async () => {
    const p = await appelApi(`/api/compta/parametres?clientId=${clientId}`, signaler);
    if (!p) return;
    const st = p.parametres.structure as string;
    setStructure(st); setChoisie(p.parametres.structureChoisie ?? null);
    if (st === "EBNL") { const e = await appelApi(`/api/compta/ebnl?clientId=${clientId}&exercice=${exercice}`, signaler); if (e) setEbnl(e); }
    if (st === "GIE") { const g = await appelApi(`/api/compta/gie?clientId=${clientId}&exercice=${exercice}`, signaler); if (g) setGie(g); }
  }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const changer = async (v: string | null) => { if (await appelApi("/api/compta/parametres", signaler, { method: "PUT", body: JSON.stringify({ clientId, structure: v }) })) { signaler({ ok: true, texte: "Nature de l'entité enregistrée." }); surChangement(); void charger(); } };
  const etat = (titre: string, lignes: LigneEtat[], brut = false) => <div><h4 className="font-semibold mb-1">{titre}</h4><table className="w-full text-xs"><tbody>{lignes.map((l) => <tr key={l.ref + l.libelle} className={`border-t border-slate-100 ${l.total ? "font-semibold bg-slate-50" : ""}`}><td className="pr-2">{l.ref}</td><td>{l.libelle}</td>{brut && <td className="text-right">{l.brut !== undefined ? fmt(l.brut) || "" : ""}</td>}{brut && <td className="text-right">{l.amort ? fmt(l.amort) : ""}</td>}<td className="text-right">{fmt(l.net) || "—"}</td></tr>)}</tbody></table></div>;
  const attestation = (m: { nom: string; quotePart: number; montant: number }) => {
    const w = window.open("", "_blank");
    if (!w || !gie) return;
    w.document.write(`<html><head><title>Attestation ${m.nom}</title><style>body{font-family:Arial;max-width:720px;margin:40px auto;line-height:1.5}h1{font-size:18px}</style></head><body><h1>Attestation de quote-part de résultat — exercice ${exercice}</h1><p><strong>${gie.entite.nom}</strong>${gie.entite.ninea ? ` — NINEA ${gie.entite.ninea}` : ""}<br>${gie.entite.adresse ?? ""}</p><p>Nous attestons que le résultat de l'exercice ${exercice} du groupement s'élève à <strong>${gie.resultat.toLocaleString("fr-FR")} FCFA</strong> et que la quote-part revenant à <strong>${m.nom}</strong>, membre à hauteur de ${m.quotePart} %, s'élève à <strong>${m.montant.toLocaleString("fr-FR")} FCFA</strong>${m.montant < 0 ? " (perte)" : ""}.</p><p>Cette quote-part est à reprendre dans la déclaration fiscale du membre, le groupement n'ayant pas opté pour l'impôt sur les sociétés.</p><p>Fait le ${new Date().toLocaleDateString("fr-FR")}.</p><p style="margin-top:60px">Signature de l'administrateur du groupement</p><script>window.print()</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-5 text-sm">
      <div className="rounded bg-slate-50 p-3 flex flex-wrap gap-3 items-end">
        <label>Nature de l&apos;entité<br /><select className={champ} value={choisie ?? ""} onChange={(e) => void changer(e.target.value || null)}><option value="">Selon la forme juridique ({STRUCTURES.find((x) => x[0] === structure)?.[1]})</option>{STRUCTURES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <span className="text-xs text-slate-500">La nature règle les saisies guidées proposées, les états produits et le traitement du résultat.</span>
      </div>

      {structure === "SOCIETE" && <p className="text-xs text-slate-500">Société : les états SYSCOHADA (onglets Déclarations &amp; états, Calendrier fiscal &amp; liasse, Flux, fiscal &amp; cut-off) s&apos;appliquent. Choisissez « ONG, association ou fondation » ou « GIE » si le dossier en relève.</p>}

      {structure === "EBNL" && (ebnl?.vide ? <p className="text-xs text-slate-500">Aucune écriture validée sur l&apos;exercice. Les saisies guidées « Cotisation », « Don » et « Subvention d&apos;exploitation » sont disponibles dans l&apos;onglet Saisie.</p> : ebnl && <>
        <div className="flex flex-wrap gap-4 text-xs">
          <span>Ressources de générosité et subventions : <strong>{fmt(ebnl.smt.ressources) || 0}</strong> — {ebnl.smt.eligible ? `sous le seuil de ${fmt(ebnl.smt.seuil)} : système minimal de trésorerie possible` : `au-dessus du seuil de ${fmt(ebnl.smt.seuil)} : système normal`}</span>
          <span>Registre des dons : {ebnl.registreDons.nombre} don(s), {fmt(ebnl.registreDons.total) || 0} ; comptabilisés en 704 : {fmt(ebnl.registreDons.comptabilises) || 0}{ebnl.registreDons.total !== ebnl.registreDons.comptabilises && <span className="text-amber-700"> (écart à expliquer)</span>}</span>
          <span>{ebnl.projets} projet(s) financé(s) — suivi dans l&apos;onglet Contrôles, budget &amp; circularisation</span>
          <button className="underline" onClick={() => void exporterXlsx(`Etats SYCEBNL ${exercice}.xlsx`, [{ nom: "Bilan", lignes: [["Réf.", "Actif", "Brut", "Amort.", "Net"], ...ebnl.bilan.actif.map((l) => [l.ref, l.libelle, l.brut ?? null, l.amort ?? null, l.net]), [], ["Réf.", "Passif", "", "", "Net"], ...ebnl.bilan.passif.map((l) => [l.ref, l.libelle, null, null, l.net])] }, { nom: "Compte de résultat", lignes: [["Réf.", "Libellé", "Montant"], ...ebnl.compteResultat.map((l) => [l.ref, l.libelle, l.net])] }, { nom: "Flux de trésorerie", lignes: [["Réf.", "Libellé", "Montant"], ...ebnl.tft.lignes.map((l) => [l.ref, l.libelle, l.montant])] }])}>Exporter en Excel</button>
        </div>
        {Math.abs(ebnl.bilan.ecart) > 1 && <p className="text-xs text-red-700">Bilan déséquilibré de {fmt(ebnl.bilan.ecart)} : vérifiez les comptes hors plan SYCEBNL.</p>}
        <div className="grid lg:grid-cols-2 gap-4">{etat("Bilan — actif", ebnl.bilan.actif, true)}{etat("Bilan — passif", ebnl.bilan.passif)}</div>
        <div className="grid lg:grid-cols-2 gap-4">{etat("Compte de résultat", ebnl.compteResultat)}<div><h4 className="font-semibold mb-1">Tableau des flux de trésorerie</h4><table className="w-full text-xs"><tbody>{ebnl.tft.lignes.map((l, i) => <tr key={i} className={`border-t border-slate-100 ${l.total ? "font-semibold bg-slate-50" : ""}`}><td className="pr-2">{l.ref}</td><td>{l.libelle}</td><td className="text-right">{fmt(l.montant) || "—"}</td></tr>)}</tbody></table>{ebnl.tft.ecart !== 0 && <p className="text-xs text-amber-700">Écart de {fmt(ebnl.tft.ecart)} avec la trésorerie du bilan.</p>}</div></div>
        <p className="text-xs text-amber-700">Modèles d&apos;états SYCEBNL (associations et ordres professionnels) à faire valider par un praticien avant la première publication.</p>
      </>)}

      {structure === "GIE" && gie && <>
        {gie.optionIS ? <p className="text-xs">Le GIE a opté pour l&apos;impôt sur les sociétés : son résultat s&apos;affecte comme celui d&apos;une société (onglet Clôture).</p> : <>
          <p>Résultat {exercice} au journal : <strong>{fmt(gie.resultat) || 0}</strong> — réparti entre les membres au prorata de leurs quotes-parts (transparence fiscale).</p>
          {!gie.membres.length ? <p className="text-xs text-amber-700">Aucun membre enregistré : renseignez les membres et leurs quotes-parts dans <a className="underline" href="/formes-juridiques">Formes juridiques</a>.</p> : <>
            {!gie.repartition.controle.ok && <p className="text-xs text-red-700">{gie.repartition.controle.message}</p>}
            <table className="text-xs"><thead><tr className="text-left text-slate-500"><th className="pr-6">Membre</th><th className="pr-6 text-right">Quote-part</th><th className="pr-6 text-right">Part du résultat</th><th /></tr></thead>
              <tbody>{gie.repartition.lignes.map((m) => <tr key={m.nom} className="border-t border-slate-100"><td className="pr-6">{m.nom}</td><td className="pr-6 text-right">{m.quotePart} %</td><td className={`pr-6 text-right ${m.montant < 0 ? "text-red-700" : ""}`}>{fmt(m.montant) || 0}</td><td><button className="underline" onClick={() => attestation(m)}>attestation</button></td></tr>)}</tbody></table>
            {gie.ecriture ? <p className="text-xs text-emerald-700">Répartition passée ({gie.ecriture.statut === "VALIDEE" ? "validée" : "brouillon"}).</p> : <div className="flex gap-2 items-end"><label className="text-xs">Date de l&apos;écriture (après l&apos;assemblée)<br /><input type="date" className={champ} value={dateRep} onChange={(e) => setDateRep(e.target.value)} /></label><button disabled={!gie.repartition.controle.ok || !gie.resultat} className="px-3 py-1.5 rounded bg-emerald-600 text-white disabled:opacity-50" onClick={async () => { if (await appelApi("/api/compta/gie", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, date: dateRep }) })) { signaler({ ok: true, texte: "Répartition passée en brouillon : compte 131 ou 139 contre le compte de chaque membre (463)." }); void charger(); surChangement(); } }}>Passer l&apos;écriture de répartition</button></div>}
          </>}
          <p className="text-xs text-amber-700">Écriture proposée : bénéfice D 131 / C 463 de chaque membre ; perte D 463 / C 139. Traitement à valider par un praticien selon les statuts du groupement.</p>
        </>}
      </>}
    </div>
  );
}

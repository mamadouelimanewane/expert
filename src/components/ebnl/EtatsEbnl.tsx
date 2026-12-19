"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { NotesAnnexes } from "./NotesAnnexes";
import { EtatsProjet } from "./EtatsProjet";
import { SmtEbnl } from "./SmtEbnl";

type L = { ref: string; libelle: string; brut?: number; amort?: number; net: number; total: boolean };
type D = { client: string; referentiel: string; annee: number; nbEcritures: number; bilan: { actif: L[]; passif: L[]; ecart: number }; compteDeResultat: L[]; smt: { ressources: number; seuil: number; eligible: boolean }; tft?: { lignes: { ref: string; libelle: string; montant: number; total: boolean; detail: { compte: string; montant: number }[] }[]; tresorerieBilan: number; ecartBilan: number; ouvertureDepuis: string }; error?: string };
const f = (n?: number) => (n === undefined ? "" : Math.round(n).toLocaleString("fr-FR"));

// Bilan, compte de résultat et tableau des flux de trésorerie SYCEBNL d'une association, calculés à partir des écritures.
export function EtatsEbnl({ clientId }: { clientId: string }) {
  const [annee, setAnnee] = useState(new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0));
  const [d, setD] = useState<D | null>(null);
  const [voirSmt, setVoirSmt] = useState(false);
  useEffect(() => { setD(null); fetch(`/api/ebnl/etats?clientId=${clientId}&annee=${annee}`).then((r) => r.json()).then(setD).catch(() => {}); }, [clientId, annee]);
  const ligne = (l: L, actif = false) => (
    <tr key={l.ref} className={`border-b border-border ${l.total ? "bg-muted/50 font-bold" : ""}`}>
      <td className="p-2 text-xs text-muted-foreground">{l.ref}</td><td className="p-2">{l.libelle}</td>
      {actif && <><td className="p-2 text-right">{l.total ? "" : f(l.brut)}</td><td className="p-2 text-right">{l.total ? "" : f(l.amort)}</td></>}
      <td className="p-2 text-right">{f(l.net)}</td>
    </tr>
  );
  return (
    <div className="space-y-4">
      <div className="apix-card flex flex-wrap items-center gap-4 p-4 text-sm">
        <label>Exercice <select value={annee} onChange={(e) => setAnnee(Number(e.target.value))} className="ml-2 rounded-lg border border-border bg-background px-3 py-2">{[0, 1, 2, 3].map((k) => { const a = new Date().getFullYear() - k; return <option key={a} value={a}>{a}</option>; })}</select></label>
        {d && !d.error && <span>{d.nbEcritures} écriture(s) · référentiel du client : <b>{d.referentiel}</b></span>}
        <button onClick={() => window.print()} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer size={14} /> Imprimer</button>
      </div>
      {d?.error && <p className="text-sm text-[#B91C1C]">{d.error}</p>}
      {d && !d.error && (
        <>
          <div className={`apix-card p-4 text-sm ${d.smt.eligible ? "" : "border-amber-300 bg-amber-50 text-[#78350F]"}`}>
            <b>Système applicable : {d.smt.eligible ? "système minimal de trésorerie possible" : "système normal obligatoire"}.</b> Subventions, dons et legs de l&apos;exercice : {f(d.smt.ressources)} FCFA pour un seuil de {f(d.smt.seuil)} FCFA. {d.smt.eligible ? "L'entité peut tenir le système minimal (bilan, compte de résultat, notes annexes) ou opter pour le système normal." : "Bilan, compte de résultat, tableau des flux de trésorerie et notes annexes sont dus."}
          </div>
          {d.referentiel !== "SYCEBNL" && <p className="text-sm text-[#B45309]">Ce client est encore en SYSCOHADA : passez-le en SYCEBNL pour que ses comptes suivent le plan des entités à but non lucratif.</p>}
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="apix-card overflow-x-auto p-4"><p className="mb-2 font-semibold">Bilan — Actif</p><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Rubrique</th><th className="p-2 text-right">Brut</th><th className="p-2 text-right">Amort. et dépréc.</th><th className="p-2 text-right">Net</th></tr></thead><tbody>{d.bilan.actif.map((l) => ligne(l, true))}</tbody></table></div>
            <div className="apix-card overflow-x-auto p-4"><p className="mb-2 font-semibold">Bilan — Passif</p><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Rubrique</th><th className="p-2 text-right">Net</th></tr></thead><tbody>{d.bilan.passif.map((l) => ligne(l))}</tbody></table>
              <p className={`mt-2 text-xs ${Math.abs(d.bilan.ecart) < 1 ? "text-[#065F46]" : "font-semibold text-[#B91C1C]"}`}>{Math.abs(d.bilan.ecart) < 1 ? "Bilan équilibré." : `Écart actif − passif : ${f(d.bilan.ecart)} FCFA (écritures déséquilibrées, à-nouveaux manquants ou comptes hors plan).`}</p></div>
          </div>
          <div className="apix-card overflow-x-auto p-4"><p className="mb-2 font-semibold">Compte de résultat</p><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Rubrique</th><th className="p-2 text-right">Exercice {d.annee}</th></tr></thead><tbody>{d.compteDeResultat.map((l) => ligne(l))}</tbody></table></div>
          {d.tft && <div className="apix-card overflow-x-auto p-4">
            <p className="mb-1 font-semibold">Tableau des flux de trésorerie (méthode directe)</p>
            <p className="mb-2 text-xs text-muted-foreground">Chaque mouvement de trésorerie est classé d&apos;après son compte de contrepartie ; les virements entre comptes de trésorerie sont neutres. Ouverture tirée {d.tft.ouvertureDepuis === "A_NOUVEAUX" ? "des écritures d'à-nouveaux de l'exercice" : "des exercices antérieurs saisis"}. Survolez une ligne pour voir ses comptes de contrepartie ; classement à revoir avant d&apos;arrêter l&apos;état.</p>
            <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Rubrique</th><th className="p-2 text-right">Exercice {d.annee}</th></tr></thead>
              <tbody>{d.tft.lignes.map((l, i) => <tr key={l.ref || i} title={l.detail.length ? l.detail.map((x) => `${x.compte} : ${f(x.montant)}`).join(" · ") : undefined} className={`border-b border-border ${l.total ? "bg-muted/50 font-bold" : ""}`}><td className="p-2 text-xs text-muted-foreground">{l.ref}</td><td className="p-2">{l.libelle}</td><td className="p-2 text-right">{f(l.montant)}</td></tr>)}</tbody></table>
            <p className={`mt-2 text-xs ${Math.abs(d.tft.ecartBilan) < 1 ? "text-[#065F46]" : "font-semibold text-[#B91C1C]"}`}>{Math.abs(d.tft.ecartBilan) < 1 ? "Contrôle : la trésorerie de clôture égale la trésorerie nette du bilan." : `Contrôle : écart de ${f(d.tft.ecartBilan)} FCFA avec la trésorerie nette du bilan (${f(d.tft.tresorerieBilan)} FCFA) — à-nouveaux manquants, comptes 54 ou 58 non soldés, ou dépréciations de trésorerie.`}</p>
          </div>}
          <NotesAnnexes clientId={clientId} annee={annee} />
          <EtatsProjet clientId={clientId} annee={annee} />
          {(d.smt.eligible || voirSmt) ? <SmtEbnl clientId={clientId} annee={annee} /> : <button onClick={() => setVoirSmt(true)} className="rounded-lg border border-border px-3 py-1.5 text-xs print:hidden">Afficher aussi les états du système minimal de trésorerie</button>}
          <p className="text-xs text-muted-foreground">Modèles du SYCEBNL pour les associations et ordres professionnels (tableaux de correspondance du texte). Le tableau des flux de trésorerie, les notes annexes et les états propres aux projets de développement (emplois-ressources, exécution budgétaire) restent à produire ; faites valider la présentation par l&apos;expert-comptable signataire avant toute publication.</p>
        </>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Mois = { periode: string; caHT: number; collectee: number; tauxApparent: number | null; declaration: { statut: string; montant: number | null } | null; statut: string; ecartCA: number | null; ecartTVA: number | null };
type Detail = { periode: string; ventilation: { taux: { taux: number; base: number; tva: number; ecritures: number }[]; atypiques: number }; autoliquidation: { base: number; tva: number; factures: number; faite: boolean }; nonResidents: number };
type Bien = { id: string; code: string; label: string; usefulLifeYears: number | null; depreciationMethod: string; fiscalMethod: string | null; fiscalLifeYears: number | null };
type Paie = { periode: string; mois: string; bulletins: number; concordant: boolean; points: { libelle: string; paie: number; compta: number; ecart: number }[] };

/** TVA approfondie, amortissements dérogatoires et rapprochement paie / comptabilité. */
export default function OngletTvaPaie({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [mois, setMois] = useState<Mois[]>([]);
  const [periode, setPeriode] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [derog, setDerog] = useState<{ biens: Bien[]; detail: { code: string; label: string; comptable: number; fiscal: number; ecart: number }[]; ecriture: { statut: string } | null } | null>(null);
  const [paie, setPaie] = useState<{ mois: Paie[]; nonReconnues: string[] } | null>(null);
  const charger = useCallback(async () => {
    const [t, d, p] = await Promise.all([appelApi(`/api/compta/tva-detail?clientId=${clientId}&exercice=${exercice}${periode ? `&periode=${periode}` : ""}`, signaler), appelApi(`/api/compta/derogatoires?clientId=${clientId}&exercice=${exercice}`, signaler), appelApi(`/api/compta/rapprochement-paie?clientId=${clientId}&exercice=${exercice}`, signaler)]);
    if (t) { setMois(t.mois); setDetail(t.detail); }
    if (d) setDerog(d);
    if (p) setPaie(p);
  }, [clientId, exercice, periode, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (url: string, corps: object, ok: string) => { const d = await appelApi(url, signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (d) { signaler({ ok: true, texte: ok }); void charger(); surChangement(); } };

  return (
    <div className="space-y-6 text-sm">
      <section className="space-y-2">
        <h3 className="font-semibold">TVA : rapprochement du déclaré et du comptabilisé</h3>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Mois</th><th className="text-right">CA HT au journal</th><th className="text-right">TVA collectée</th><th className="text-right">Taux apparent</th><th>Projet de déclaration</th><th>Rapprochement</th><th /></tr></thead>
          <tbody>{mois.map((m) => <tr key={m.periode} className={`border-t border-slate-100 ${periode === m.periode ? "bg-emerald-50" : ""}`}><td>{m.periode}</td><td className="text-right">{fmt(m.caHT) || "—"}</td><td className="text-right">{fmt(m.collectee) || "—"}</td><td className={`text-right ${m.tauxApparent !== null && m.caHT && (m.tauxApparent < 10 || m.tauxApparent > 18.5) ? "text-amber-700" : ""}`}>{m.tauxApparent !== null ? `${m.tauxApparent} %` : "—"}</td><td>{m.declaration ? `${m.declaration.statut === "DRAFT" ? "brouillon" : m.declaration.statut.toLowerCase()} — ${fmt(m.declaration.montant ?? 0) || 0}` : "aucun"}</td><td className={m.statut === "ECART" ? "text-red-700" : m.statut === "CONCORDANT" ? "text-emerald-700" : "text-slate-400"}>{m.statut === "ECART" ? `écart CA ${fmt(m.ecartCA ?? 0) || 0}, TVA ${fmt(m.ecartTVA ?? 0) || 0}` : m.statut === "CONCORDANT" ? "concordant" : "—"}</td><td><button className="underline" onClick={() => setPeriode(m.periode)}>détail</button></td></tr>)}</tbody></table>
        <p className="text-xs text-slate-500">Un écart signifie que des écritures du mois ont changé depuis le projet de déclaration : recalculez le projet (Déclarations &amp; états) avant de déposer. Taux apparent hors de 10–18 % : opérations exonérées ou TVA oubliée.</p>
        {detail && <div className="rounded border border-slate-200 p-3 space-y-2">
          <h4 className="font-semibold">Détail {detail.periode}</h4>
          <table className="text-xs"><thead><tr className="text-left text-slate-500"><th className="pr-6">Taux</th><th className="text-right pr-6">Base HT</th><th className="text-right pr-6">TVA</th><th className="text-right">Factures</th></tr></thead><tbody>{detail.ventilation.taux.map((t) => <tr key={t.taux}><td>{t.taux ? `${t.taux} %` : "Exonéré ou hors champ"}</td><td className="text-right pr-6">{fmt(t.base)}</td><td className="text-right pr-6">{fmt(t.tva) || "—"}</td><td className="text-right">{t.ecritures}</td></tr>)}</tbody></table>
          {detail.ventilation.atypiques > 0 && <p className="text-xs text-amber-700">{detail.ventilation.atypiques} facture(s) dont le taux ne correspond à aucun taux connu : à vérifier.</p>}
          <p className="text-xs">Autoliquidation : {detail.nonResidents ? `${detail.autoliquidation.factures} facture(s) de fournisseurs non résidents sans TVA, base ${fmt(detail.autoliquidation.base) || 0}, TVA ${fmt(detail.autoliquidation.tva) || 0}.` : "aucun fournisseur marqué « non résident » (onglet Tiers)."} {detail.autoliquidation.faite ? <span className="text-emerald-700">Écriture passée.</span> : detail.autoliquidation.tva > 0 && <button className="underline text-emerald-700" onClick={() => poster("/api/compta/tva-detail", { periode: detail.periode }, "TVA autoliquidée passée en brouillon.")}>Passer l&apos;écriture d&apos;autoliquidation</button>}</p>
        </div>}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Amortissements dérogatoires {exercice}</h3>
        {derog && <>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Bien</th><th>Plan comptable</th><th>Plan fiscal</th><th className="text-right">Dotation comptable</th><th className="text-right">Dotation fiscale</th><th className="text-right">Écart</th></tr></thead>
            <tbody>{derog.biens.filter((b) => b.usefulLifeYears).map((b) => { const d = derog.detail.find((x) => x.code === b.code); return <tr key={b.id} className="border-t border-slate-100"><td>{b.code} {b.label}</td><td>{b.depreciationMethod.toLowerCase()}, {b.usefulLifeYears} ans</td><td><select className={champ} value={b.fiscalMethod ?? ""} onChange={(e) => poster("/api/compta/derogatoires", { action: "plan", id: b.id, fiscalMethod: e.target.value || null, fiscalLifeYears: b.fiscalLifeYears }, "Plan fiscal enregistré.")}><option value="">identique</option><option value="LINEAIRE">linéaire</option><option value="DEGRESSIF">dégressif</option></select> <input type="number" min={1} className={`${champ} w-14`} placeholder="ans" defaultValue={b.fiscalLifeYears ?? ""} onBlur={(e) => { const v = Number(e.target.value) || null; if (v !== b.fiscalLifeYears) void poster("/api/compta/derogatoires", { action: "plan", id: b.id, fiscalMethod: b.fiscalMethod, fiscalLifeYears: v }, "Durée fiscale enregistrée."); }} /></td><td className="text-right">{d ? fmt(d.comptable) : "—"}</td><td className="text-right">{d ? fmt(d.fiscal) : "—"}</td><td className={`text-right ${d && d.ecart < 0 ? "text-sky-700" : ""}`}>{d ? fmt(d.ecart) : "—"}</td></tr>; })}</tbody></table>
          {derog.ecriture ? <p className="text-xs text-emerald-700">Écriture déjà passée ({derog.ecriture.statut === "VALIDEE" ? "validée" : "brouillon"}).</p> : derog.detail.length > 0 && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => poster("/api/compta/derogatoires", { action: "comptabiliser", exercice }, "Amortissements dérogatoires passés en brouillon (851/151 ou 151/861).")}>Comptabiliser les dérogatoires</button>}
        </>}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Rapprochement paie / comptabilité</h3>
        {paie && (paie.mois.length ? paie.mois.map((m) => <div key={m.periode} className={`rounded p-2 text-xs ${m.concordant ? "bg-emerald-50" : "bg-amber-50"}`}><strong>{m.periode}</strong> ({m.bulletins} bulletins) — {m.concordant ? "concordant" : "écarts à expliquer"}
          {!m.concordant && <table className="mt-1"><tbody>{m.points.map((x) => <tr key={x.libelle}><td className="pr-4">{x.libelle}</td><td className="text-right pr-4">paie {fmt(x.paie) || 0}</td><td className="text-right pr-4">compta {fmt(x.compta) || 0}</td><td className={`text-right ${x.ecart ? "text-red-700" : ""}`}>{x.ecart ? `écart ${fmt(x.ecart)}` : "ok"}</td></tr>)}</tbody></table>}</div>) : <p className="text-xs text-slate-500">Aucune période de paie sur cet exercice.</p>)}
        {paie && paie.nonReconnues.length > 0 && <p className="text-xs text-amber-700">Périodes dont le mois n&apos;a pas été reconnu : {paie.nonReconnues.join(", ")}.</p>}
      </section>
    </div>
  );
}

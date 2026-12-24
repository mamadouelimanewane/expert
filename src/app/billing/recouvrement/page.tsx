"use client";

import { useCallback, useEffect, useState } from "react";

type Tranches = { aEchoir: number; j0_30: number; j31_60: number; j61_90: number; plus90: number; total: number };
type Facture = { id: string; invoiceNumber: string; dueDate: string; total: number; jours: number; echue: boolean; niveauAtteint: number; derniereRelance: string | null; promesseLe: string | null; note: string | null; aFaire: number | null };
type Client = { clientId: string; nom: string; email: string | null; telephone: string | null; lienPaiement: string | null; balance: Tranches; factures: Facture[] };
const NIVEAUX = ["À échoir", "Rappel courtois", "Second rappel", "Relance ferme", "Mise en demeure"];
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const TRANCHES: [keyof Tranches, string][] = [["aEchoir", "À échoir"], ["j0_30", "0–30 j"], ["j31_60", "31–60 j"], ["j61_90", "61–90 j"], ["plus90", "+90 j"]];

export default function RecouvrementPage() {
  const [data, setData] = useState<{ parClient: Client[]; global: Tranches; delaiMoyen: number | null; relanceAuto: boolean; email: boolean; whatsappApi: boolean } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [apercu, setApercu] = useState<{ clientId: string; niveau: number; sujet: string; texte: string; lienWhatsApp: string | null } | null>(null);

  const charger = useCallback(async () => {
    const r = await fetch("/api/recouvrement"); const d = await r.json().catch(() => ({}));
    if (r.ok) setData(d); else setMessage({ ok: false, texte: d.error ?? "Erreur." });
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const poster = async (corps: object, ok: string) => {
    const r = await fetch("/api/recouvrement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? { ok: true, texte: ok } : { ok: false, texte: d.error ?? "Erreur." });
    if (r.ok) { setApercu(null); void charger(); }
  };
  const voir = async (clientId: string) => {
    const r = await fetch(`/api/recouvrement?apercu=${clientId}`); const d = await r.json().catch(() => ({}));
    if (r.ok) setApercu({ clientId, ...d }); else setMessage({ ok: false, texte: d.error ?? "Erreur." });
  };

  if (!data) return <div className="p-6 text-sm text-slate-500">{message?.texte ?? "Chargement…"}</div>;
  const echu = data.global.total - data.global.aEchoir;
  return (
    <div className="p-6 space-y-4 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Recouvrement des honoraires</h1>
        <p className="text-sm text-slate-600">Balance âgée des factures ouvertes, relances graduées (rappel, second rappel, relance ferme, mise en demeure), promesses de paiement et lien de paiement en ligne par le portail du client.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-7 gap-2 text-sm">
        <div className="rounded border p-2"><div className="text-xs text-slate-500">Encours total</div><div className="font-semibold">{f(data.global.total)}</div></div>
        <div className="rounded border p-2 bg-red-50"><div className="text-xs text-slate-500">Dont échu</div><div className="font-semibold">{f(echu)}</div></div>
        {TRANCHES.map(([k, l]) => <div key={k} className="rounded border p-2"><div className="text-xs text-slate-500">{l}</div><div className="font-semibold">{f(data.global[k])}</div></div>)}
      </div>
      <p className="text-sm text-slate-600">Délai moyen de paiement sur 12 mois : {data.delaiMoyen === null ? "pas encore de facture payée" : `${data.delaiMoyen} jours`}. Montants en FCFA.</p>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={data.relanceAuto} disabled={!data.email} onChange={(e) => poster({ action: "reglage", relanceAuto: e.target.checked }, e.target.checked ? "Relances automatiques activées." : "Relances automatiques désactivées.")} />
        Relancer automatiquement par e-mail chaque matin (rappel, second rappel, relance ferme ; la mise en demeure reste à votre initiative){!data.email && " — e-mail non configuré"}
      </label>

      {message && <div className={`text-sm rounded px-3 py-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</div>}
      {!data.parClient.length && <p className="text-sm text-slate-500">Aucune facture d&apos;honoraires ouverte.</p>}

      {data.parClient.map((c) => (
        <div key={c.clientId} className="rounded border border-slate-200 p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <div className="font-semibold">{c.nom}</div>
              <div className="text-xs text-slate-500">{f(c.balance.total)} FCFA ouverts, dont {f(c.balance.total - c.balance.aEchoir)} échus · {c.email ?? "pas d'e-mail"} · {c.telephone ? `+${c.telephone}` : "pas de numéro"} · {c.lienPaiement ? "paiement en ligne par le portail" : "portail fermé (pas de lien de paiement)"}</div>
            </div>
            {c.factures.some((x) => x.echue) && <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => voir(c.clientId)}>Préparer la relance</button>}
          </div>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th>Facture</th><th>Échéance</th><th className="text-right">Montant</th><th>Retard</th><th>Dernière relance</th><th>Promesse</th><th /></tr></thead>
            <tbody>
              {c.factures.map((x) => (
                <tr key={x.id} className="border-t border-slate-100">
                  <td>{x.invoiceNumber}</td><td>{new Date(x.dueDate).toLocaleDateString("fr-FR")}</td><td className="text-right">{f(x.total)}</td>
                  <td className={x.jours > 60 ? "text-red-700" : ""}>{x.echue ? `${x.jours} j` : "—"}{x.aFaire && <span className="ml-1 rounded bg-amber-100 px-1">{NIVEAUX[x.aFaire]} à faire</span>}</td>
                  <td>{x.derniereRelance ? `${NIVEAUX[x.niveauAtteint]} le ${new Date(x.derniereRelance).toLocaleDateString("fr-FR")}` : "—"}</td>
                  <td><input type="date" className="border rounded px-1" defaultValue={x.promesseLe?.slice(0, 10) ?? ""} onBlur={(e) => { if ((e.target.value || null) !== (x.promesseLe?.slice(0, 10) ?? null)) void poster({ action: "promesse", invoiceId: x.id, promesseLe: e.target.value || null }, "Promesse enregistrée : pas de relance avant cette date."); }} /></td>
                  <td><button className="underline" onClick={() => { const d = prompt("Date du paiement (AAAA-MM-JJ)", new Date().toISOString().slice(0, 10)); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) void poster({ action: "payee", invoiceId: x.id, paidDate: d }, "Facture marquée payée."); }}>Payée</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {apercu?.clientId === c.clientId && (
            <div className="rounded bg-slate-50 p-2 space-y-2">
              <div className="text-sm font-medium">{NIVEAUX[apercu.niveau]} — {apercu.sujet}</div>
              <pre className="text-xs whitespace-pre-wrap">{apercu.texte}</pre>
              <div className="flex flex-wrap gap-2 text-sm">
                {c.email && data.email && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => poster({ action: "relancer", clientId: c.clientId, canal: "EMAIL" }, "Relance envoyée par e-mail.")}>Envoyer par e-mail</button>}
                {c.telephone && data.whatsappApi && <button className="px-3 py-1.5 rounded bg-green-600 text-white" onClick={() => poster({ action: "relancer", clientId: c.clientId, canal: "WHATSAPP" }, "Relance envoyée sur WhatsApp.")}>Envoyer sur WhatsApp</button>}
                {apercu.lienWhatsApp && <a className="px-3 py-1.5 rounded border border-green-600 text-green-700" href={apercu.lienWhatsApp} target="_blank" rel="noreferrer" onClick={() => { void poster({ action: "relancer", clientId: c.clientId, canal: "LIEN" }, "Relance notée (WhatsApp ouvert)."); }}>Ouvrir dans WhatsApp</a>}
                <button className="px-3 py-1.5 rounded border" onClick={() => { void navigator.clipboard?.writeText(apercu.texte); void poster({ action: "relancer", clientId: c.clientId, canal: "MANUEL" }, "Message copié, relance notée."); }}>Copier et noter</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

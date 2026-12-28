"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LoadingState } from "@/components/ui/LoadingState";

type Objet = { nature: "DECLARATION" | "FACTURE"; id: string; libelle: string; echeance: string; enRetard?: boolean; montant?: number };
type Dossier = { clientId: string; nom: string; email: string | null; telephone: string | null; objets: Objet[]; sujet: string; texte: string; lienWhatsApp: string | null; portail: boolean; dernierRappel: string | null };

export default function RappelsClientsPage() {
  const [dossiers, setDossiers] = useState<Dossier[] | null>(null);
  const [reglage, setReglage] = useState({ emailAuto: false, joursAvant: 5 });
  const [email, setEmail] = useState(false);
  const [whatsappApi, setWhatsappApi] = useState(false);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const charger = useCallback(async () => {
    const r = await fetch("/api/relances/echeances"); const d = await r.json().catch(() => ({}));
    if (!r.ok) { setMessage({ ok: false, texte: d.error ?? "Erreur." }); setDossiers([]); return; }
    setDossiers(d.dossiers); setReglage(d.reglage); setEmail(d.email); setWhatsappApi(d.whatsappApi);
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const poster = async (corps: object) => {
    const r = await fetch("/api/relances/echeances", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? { ok: true, texte: "C'est fait." } : { ok: false, texte: d.error ?? "Erreur." });
    if (r.ok) void charger();
    return r.ok;
  };

  return (
    <div className="p-6 space-y-4 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Rappels aux clients</h1>
        <p className="text-sm text-slate-600">Déclarations à déposer bientôt ou en retard et factures d&apos;honoraires échues, regroupées en un seul message par client. Les justificatifs manquants se réclament depuis <Link className="underline" href="/comptabilite/pieces-a-reclamer">Pièces à réclamer</Link>.</p>
      </div>

      <div className="rounded border border-slate-200 p-3 flex flex-wrap gap-4 items-end text-sm">
        <label>Rappeler les déclarations<br /><input type="number" min={1} max={30} className="border border-slate-300 rounded px-2 py-1 w-16" value={reglage.joursAvant} onChange={(e) => setReglage({ ...reglage, joursAvant: Number(e.target.value) })} /> jours avant l&apos;échéance</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={reglage.emailAuto} disabled={!email} onChange={(e) => setReglage({ ...reglage, emailAuto: e.target.checked })} /> Envoi automatique par e-mail chaque matin (une fois par semaine et par client au plus)</label>
        <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "reglage", ...reglage })}>Enregistrer</button>
        {!email && <p className="w-full text-xs text-amber-700">L&apos;envoi d&apos;e-mails n&apos;est pas encore configuré (variables SMTP dans Vercel) : utilisez WhatsApp ou copiez le message.</p>}
      </div>

      {message && <div className={`text-sm rounded px-3 py-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</div>}
      {dossiers === null && <LoadingState />}
      {dossiers?.length === 0 && <p className="text-sm text-slate-500">Aucun rappel dû aujourd&apos;hui. Les échéances proviennent des déclarations du suivi fiscal et les impayés des factures d&apos;honoraires envoyées.</p>}

      {dossiers?.map((d) => (
        <div key={d.clientId} className="rounded border border-slate-200 p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <div className="font-semibold">{d.nom}</div>
              <div className="text-xs text-slate-500">{d.email ?? "pas d'e-mail"} · {d.telephone ? `+${d.telephone}` : "pas de numéro valide"}{d.dernierRappel && ` · dernier rappel le ${new Date(d.dernierRappel).toLocaleDateString("fr-FR")}`} · {d.portail ? "lien de dépôt du portail inclus" : <Link className="underline" href={`/clients/${d.clientId}`}>portail fermé : l&apos;ouvrir pour inclure un lien de dépôt</Link>}</div>
            </div>
            <div className="flex gap-2 text-sm">
              {d.email && email && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => poster({ action: "envoyer", clientId: d.clientId, canal: "EMAIL" })}>Envoyer par e-mail</button>}
              {d.telephone && whatsappApi && <button className="px-3 py-1.5 rounded bg-green-600 text-white" onClick={() => poster({ action: "envoyer", clientId: d.clientId, canal: "WHATSAPP" })}>Envoyer sur WhatsApp</button>}
              {d.lienWhatsApp && <a className="px-3 py-1.5 rounded border border-green-600 text-green-700" href={d.lienWhatsApp} target="_blank" rel="noreferrer" onClick={() => { void poster({ action: "lien", clientId: d.clientId }); }}>Ouvrir dans WhatsApp</a>}
              <button className="px-3 py-1.5 rounded border border-slate-300" onClick={() => { void navigator.clipboard?.writeText(d.texte); setMessage({ ok: true, texte: "Message copié." }); }}>Copier</button>
            </div>
          </div>
          <ul className="text-sm list-disc pl-5">
            {d.objets.map((o) => <li key={o.id} className={o.nature === "DECLARATION" && o.enRetard ? "text-red-700" : ""}>{o.libelle} — {o.nature === "FACTURE" ? `${Math.round(o.montant ?? 0).toLocaleString("fr-FR")} FCFA, échue le` : "échéance le"} {new Date(o.echeance).toLocaleDateString("fr-FR")}{o.nature === "DECLARATION" && o.enRetard ? " (dépassée)" : ""}</li>)}
          </ul>
          <button className="text-xs underline" onClick={() => setOuvert(ouvert === d.clientId ? null : d.clientId)}>{ouvert === d.clientId ? "Masquer" : "Voir"} le message</button>
          {ouvert === d.clientId && <pre className="text-xs whitespace-pre-wrap bg-slate-50 rounded p-2">{d.texte}</pre>}
        </div>
      ))}
    </div>
  );
}

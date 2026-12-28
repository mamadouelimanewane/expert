"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, type Message } from "./commun";
import { confirmer } from "@/components/ui/Confirmation";

type C = { id: string; compteBanque: string; banque: string; actif: boolean; derniereReception: string | null; operationsRecues: number; adresse: string };

export default function ConnexionsBancaires({ clientId, signaler }: { clientId: string; signaler: (m: Message) => void }) {
  const [liste, setListe] = useState<C[]>([]);
  const [n, setN] = useState({ banque: "", compteBanque: "521100" });
  const [secret, setSecret] = useState<{ adresse: string; secret: string } | null>(null);
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/connexions-bancaires?clientId=${clientId}`, signaler); if (d) setListe(d.connexions); }, [clientId, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object) => { const d = await appelApi("/api/compta/connexions-bancaires", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (d) { if (d.secret) setSecret({ adresse: d.adresse, secret: d.secret }); void charger(); } };
  return (
    <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
      <h3 className="font-semibold">Comptes connectés</h3>
      <p className="text-xs text-slate-600">Pour recevoir les opérations sans import : créez une connexion, puis transmettez l&apos;adresse et le secret à l&apos;agrégateur, à la banque ou à l&apos;opérateur (Wave, Orange Money…) qui enverra les opérations. Elles s&apos;ajoutent aux relevés du dossier et sont rapprochées automatiquement.</p>
      <div className="flex flex-wrap gap-2 items-end">
        <label>Banque ou opérateur<br /><input className={champ} value={n.banque} onChange={(e) => setN({ ...n, banque: e.target.value })} /></label>
        <label>Compte du journal<br /><input className={`${champ} w-24`} value={n.compteBanque} onChange={(e) => setN({ ...n, compteBanque: e.target.value.replace(/\D/g, "") })} /></label>
        <button disabled={!n.banque} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={() => poster({ action: "creer", ...n })}>Créer la connexion</button>
      </div>
      {secret && (
        <div className="rounded border border-amber-300 bg-amber-50 p-2 text-xs space-y-1">
          <p><strong>Adresse :</strong> <code className="break-all">{secret.adresse}</code></p>
          <p><strong>Secret (affiché une seule fois) :</strong> <code className="break-all">{secret.secret}</code></p>
          <p>À envoyer dans l&apos;en-tête « Authorization: Bearer &lt;secret&gt; », corps JSON : {"{ operations: [{ date, libelle, montant, sens, reference }] }"}. Conservez le secret dans un coffre : il ne sera plus affiché.</p>
          <button className="underline" onClick={() => setSecret(null)}>J&apos;ai conservé le secret</button>
        </div>
      )}
      {liste.length > 0 && <table className="w-full text-xs"><tbody>{liste.map((c) => (
        <tr key={c.id} className={`border-t border-slate-100 ${c.actif ? "" : "text-slate-400"}`}><td>{c.banque}</td><td>{c.compteBanque}</td><td>{c.operationsRecues} opération(s) reçue(s){c.derniereReception && `, dernière le ${new Date(c.derniereReception).toLocaleString("fr-FR")}`}</td>
          <td className="space-x-2 text-right"><button className="underline" onClick={() => poster({ action: "basculer", id: c.id })}>{c.actif ? "suspendre" : "réactiver"}</button><button className="underline" onClick={async () => { if ((await confirmer("Générer un nouveau secret ? L'ancien cessera de fonctionner immédiatement."))) void poster({ action: "nouveauSecret", id: c.id }); }}>nouveau secret</button></td></tr>
      ))}</tbody></table>}
    </div>
  );
}

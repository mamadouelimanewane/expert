"use client";

import { useCallback, useEffect, useState } from "react";
import { LifeBuoy, LogOut, Network, ShieldCheck } from "lucide-react";
import { confirmer } from "@/components/ui/Confirmation";

type Acces = { id: string; motif: string; debut: string; fin: string; revoqueLe: string | null; utiliseLe: string | null; actif: boolean };
type D = { ipAutorisees: string[]; deuxFacteursObligatoire: boolean; monIp: string | null; acces: Acces[]; heures: number[] };

export default function SecuriteCabinetPage() {
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState("");
  const [ips, setIps] = useState("");
  const [heures, setHeures] = useState(2);
  const [motif, setMotif] = useState("");
  const charger = useCallback(() => fetch("/api/securite/cabinet").then(async (r) => { const j = await r.json(); if (r.ok) { setD(j); setIps(j.ipAutorisees.join("\n")); } else setMsg(j.error); }), []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => {
    const r = await fetch("/api/securite/cabinet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? j.message : j.error ?? "Erreur.");
    if (r.ok) void charger();
    return r.ok;
  };
  const dt = (s: string) => new Date(s).toLocaleString("fr-FR");
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><ShieldCheck /> Sécurité du cabinet</h1>
        <p className="page-subtitle">Double authentification, adresses autorisées, accès du support et déconnexion des comptes. Réservé à l&apos;administrateur.</p>
      </div>
      {msg && <p className="rounded bg-slate-100 p-2 text-sm">{msg}</p>}
      {d && <>
        <section className="apix-card space-y-2 p-5">
          <h2 className="font-semibold">Double authentification</h2>
          <p className="text-sm text-muted-foreground">Elle est toujours exigée de l&apos;administrateur. Vous pouvez l&apos;exiger de tous les comptes du cabinet : chacun devra l&apos;activer à sa prochaine connexion avant d&apos;accéder aux dossiers.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.deuxFacteursObligatoire} onChange={(e) => void agir({ action: "deuxFacteurs", obligatoire: e.target.checked })} /> Exiger la double authentification de tous les comptes</label>
        </section>

        <section className="apix-card space-y-2 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Network size={18} /> Adresses IP autorisées</h2>
          <p className="text-sm text-muted-foreground">Facultatif. Si la liste est remplie, la connexion et chaque action ne sont acceptées que depuis ces adresses (une par ligne ; plages IPv4 acceptées, ex. 196.207.10.0/24). Liste vide : toutes les adresses. Votre adresse actuelle : <b>{d.monIp ?? "inconnue"}</b>.</p>
          <textarea className="h-28 w-full rounded border p-2 font-mono text-sm" value={ips} onChange={(e) => setIps(e.target.value)} placeholder={d.monIp ?? ""} />
          <div className="flex gap-2">
            <button className="apix-btn apix-btn-primary" onClick={() => void agir({ action: "ip", liste: ips.split(/[\n,;]/).map((s) => s.trim()).filter(Boolean) })}>Enregistrer la liste</button>
            {d.monIp && !ips.includes(d.monIp) && <button className="apix-btn" onClick={() => setIps((v) => (v.trim() ? v.trim() + "\n" : "") + d.monIp)}>Ajouter mon adresse</button>}
          </div>
        </section>

        <section className="apix-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><LifeBuoy size={18} /> Accès du support</h2>
          <p className="text-sm text-muted-foreground">Par défaut, l&apos;équipe Cabinet 360 ne voit pas le contenu de vos dossiers. Si vous demandez de l&apos;aide, vous pouvez lui ouvrir une vue de diagnostic en lecture seule, pour une durée limitée. Chaque consultation est inscrite à votre journal et vous pouvez retirer l&apos;accès à tout moment.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">Durée <select className="ml-1 rounded border p-1" value={heures} onChange={(e) => setHeures(Number(e.target.value))}>{d.heures.map((h) => <option key={h} value={h}>{h} h</option>)}</select></label>
            <input className="min-w-64 flex-1 rounded border p-1.5 text-sm" placeholder="Motif (ex. écart sur la balance de mars)" value={motif} onChange={(e) => setMotif(e.target.value)} />
            <button className="apix-btn apix-btn-primary" disabled={motif.trim().length < 5} onClick={async () => { if (await agir({ action: "accorderSupport", heures, motif })) setMotif(""); }}>Accorder l&apos;accès</button>
          </div>
          <table className="w-full text-sm"><tbody>{d.acces.map((a) => <tr key={a.id} className="border-t"><td className="py-1.5">{dt(a.debut)} → {dt(a.fin)}</td><td>{a.motif}</td><td>{a.actif ? <span className="text-emerald-700">actif</span> : a.revoqueLe ? "retiré" : "expiré"}{a.utiliseLe ? ` · consulté le ${dt(a.utiliseLe)}` : ""}</td><td>{a.actif && <button className="underline text-red-700" onClick={() => void agir({ action: "revoquerSupport", id: a.id })}>retirer</button>}</td></tr>)}{!d.acces.length && <tr><td className="text-muted-foreground">Aucun accès accordé.</td></tr>}</tbody></table>
        </section>

        <section className="apix-card space-y-2 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><LogOut size={18} /> Déconnecter tous les comptes</h2>
          <p className="text-sm text-muted-foreground">En cas de doute (ordinateur perdu, départ d&apos;un collaborateur), toutes les sessions ouvertes des autres comptes du cabinet sont fermées immédiatement ; chacun devra se reconnecter.</p>
          <button className="apix-btn text-red-700" onClick={async () => { if ((await confirmer("Déconnecter tous les autres comptes du cabinet ?"))) void agir({ action: "deconnecterTous" }); }}>Déconnecter tous les autres comptes</button>
        </section>
      </>}
    </div>
  );
}

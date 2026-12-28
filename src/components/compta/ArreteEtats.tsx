"use client";

import { useCallback, useEffect, useState } from "react";
import { confirmer } from "@/components/ui/Confirmation";

type Piece = { code: string; libelle: string };
type Donnees = {
  exercice: number;
  empreinteActuelle: string | null;
  erreurEtats: string | null;
  concordanceOk: boolean;
  arrete: { empreinteEtats: string; texte: string; expertNom: string | null; expertQualite: string | null; expertSigneLe: string | null; depot: { pieces?: Record<string, boolean>; reference?: string | null; deposeLe?: string | null } | null; modifieDepuis: boolean } | null;
  dirigeant: { etat: string; nom: string; email: string; signeeAt: string | null; motifRefus: string | null; lien: string | null } | null;
  piecesDepot: Piece[];
  emailConfigure: boolean;
};
const ETAT: Record<string, string> = { ENVOYEE: "en attente de signature", SIGNEE: "signé", REFUSEE: "refusé", ANNULEE: "annulé", EXPIREE: "lien expiré" };
const champ = "rounded border border-slate-300 px-2 py-1 text-sm";

/** Arrêté des comptes : empreinte scellée des états, signature de l'expert, signature électronique du dirigeant, dossier de dépôt. */
export default function ArreteEtats({ clientId, exercice }: { clientId: string; exercice: number }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const [qualite, setQualite] = useState("Expert-comptable");
  const [dir, setDir] = useState({ nom: "", email: "" });
  const [depot, setDepot] = useState<{ pieces: Record<string, boolean>; reference: string; deposeLe: string }>({ pieces: {}, reference: "", deposeLe: "" });
  const charger = useCallback(async () => {
    const r = await fetch(`/api/compta/arrete-etats?clientId=${clientId}&exercice=${exercice}`);
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg({ ok: false, texte: x.error ?? "Erreur." }); return; }
    setD(x);
    const dp = x.arrete?.depot;
    setDepot({ pieces: dp?.pieces ?? {}, reference: dp?.reference ?? "", deposeLe: dp?.deposeLe ?? "" });
  }, [clientId, exercice]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => {
    const r = await fetch("/api/compta/arrete-etats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, exercice, ...corps }) });
    const x = await r.json().catch(() => ({}));
    setMsg({ ok: r.ok, texte: r.ok ? (x.avertissement ?? ok) + (x.lien ? ` Lien : ${x.lien}` : "") : x.error ?? "Erreur." });
    if (r.ok) void charger();
    return r.ok;
  };
  if (!d) return null;
  const a = d.arrete;

  return (
    <section className="rounded border border-slate-200 p-3 space-y-3 print:hidden">
      <h3 className="font-semibold">Arrêté et signature des états financiers {exercice}</h3>
      {!a ? (
        <div className="space-y-2 text-sm">
          <p className="text-xs text-slate-600">L&apos;arrêté scelle les états : leur empreinte SHA-256 est enregistrée avec la signature de l&apos;expert. Toute modification ultérieure des écritures est détectée. {d.concordanceOk ? "" : "La concordance doit être conforme avant l'arrêté."}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs">Qualité du signataire<br /><input className={`${champ} w-64`} value={qualite} onChange={(e) => setQualite(e.target.value)} /></label>
            <button type="button" className="rounded bg-emerald-700 px-3 py-1.5 text-sm text-white disabled:opacity-50" disabled={!d.concordanceOk || qualite.trim().length < 3} onClick={() => poster({ action: "arreter", qualite }, "États arrêtés et signés par l'expert.")}>Arrêter et signer en tant qu&apos;expert</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          {a.modifieDepuis && <p className="rounded bg-red-50 px-2 py-1 text-xs text-red-800">Les états ont changé depuis l&apos;arrêté : l&apos;empreinte ne correspond plus. Rouvrez l&apos;arrêté pour signer les nouveaux états.</p>}
          <p className="text-xs">Arrêté par <strong>{a.expertNom}</strong> ({a.expertQualite}) le {a.expertSigneLe ? new Date(a.expertSigneLe).toLocaleString("fr-FR") : ""}. Empreinte : <code className="break-all text-[11px]">{a.empreinteEtats}</code></p>
          <div className="space-y-1">
            <p className="text-xs font-semibold">Signature du dirigeant</p>
            {d.dirigeant ? <p className="text-xs">{d.dirigeant.nom} ({d.dirigeant.email}) — {ETAT[d.dirigeant.etat] ?? d.dirigeant.etat}{d.dirigeant.signeeAt && ` le ${new Date(d.dirigeant.signeeAt).toLocaleString("fr-FR")}`}{d.dirigeant.motifRefus && ` : ${d.dirigeant.motifRefus}`}{d.dirigeant.lien && <> · <span className="break-all text-slate-500">{d.dirigeant.lien}</span></>}</p> : null}
            {(!d.dirigeant || ["REFUSEE", "ANNULEE", "EXPIREE"].includes(d.dirigeant.etat)) && !a.modifieDepuis && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs">Nom du dirigeant<br /><input className={`${champ} w-52`} value={dir.nom} onChange={(e) => setDir({ ...dir, nom: e.target.value })} /></label>
                <label className="text-xs">E-mail<br /><input type="email" className={`${champ} w-60`} value={dir.email} onChange={(e) => setDir({ ...dir, email: e.target.value })} /></label>
                <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-sm text-white disabled:opacity-50" disabled={!d.emailConfigure || dir.nom.length < 3 || !dir.email.includes("@")} onClick={() => poster({ action: "dirigeant", ...dir }, "Demande de signature envoyée au dirigeant.")}>Envoyer la demande de signature</button>
                {!d.emailConfigure && <span className="text-xs text-amber-800">Envoi d&apos;e-mails non configuré (SMTP) : la signature du dirigeant n&apos;est pas disponible.</span>}
              </div>
            )}
            <p className="text-[11px] text-slate-500">Le dirigeant reçoit un lien personnel ; il confirme son identité par un code envoyé par e-mail, puis signe le texte de l&apos;arrêté (chiffres clés et empreinte des états). Signature électronique simple, avec preuve horodatée.</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold">Dossier de dépôt</p>
            {d.piecesDepot.map((p) => <label key={p.code} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!depot.pieces[p.code]} onChange={(e) => setDepot({ ...depot, pieces: { ...depot.pieces, [p.code]: e.target.checked } })} />{p.libelle}</label>)}
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs">Référence du dépôt<br /><input className={`${champ} w-52`} value={depot.reference} onChange={(e) => setDepot({ ...depot, reference: e.target.value })} /></label>
              <label className="text-xs">Déposé le<br /><input type="date" className={champ} value={depot.deposeLe} onChange={(e) => setDepot({ ...depot, deposeLe: e.target.value })} /></label>
              <button type="button" className="rounded border border-slate-300 px-3 py-1.5 text-sm" onClick={() => poster({ action: "depot", pieces: depot.pieces, reference: depot.reference || null, deposeLe: depot.deposeLe || null }, "Dossier de dépôt enregistré.")}>Enregistrer</button>
            </div>
            <p className="text-[11px] text-slate-500">Liste indicative, à adapter à la forme de la société et aux exigences du greffe et de l&apos;administration fiscale du pays.</p>
          </div>
          <button type="button" className="text-xs text-red-700 underline" onClick={async () => { if ((await confirmer("Rouvrir l'arrêté ? Les signatures recueillies sont abandonnées et une demande en attente est annulée."))) void poster({ action: "rouvrir" }, "Arrêté rouvert."); }}>Rouvrir l&apos;arrêté</button>
        </div>
      )}
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.texte}</p>}
    </section>
  );
}

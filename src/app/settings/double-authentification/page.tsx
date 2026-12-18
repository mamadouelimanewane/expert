"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { CheckCircle2, Copy, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "@/lib/toast";

type Etat = { actif: boolean; activeLe: string | null; codesRestants: number; obligatoire: boolean; email: string };

export default function DoubleAuthentificationPage() {
  const { update } = useSession();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [prep, setPrep] = useState<{ secret: string; lien: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [occupe, setOccupe] = useState(false);

  const charger = () => fetch("/api/securite/double-authentification").then((r) => r.json()).then(setEtat).catch(() => {});
  useEffect(() => { charger(); }, []);

  const appel = async (action: string) => {
    setOccupe(true);
    try {
      const r = await fetch("/api/securite/double-authentification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, code }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error); return; }
      if (action === "preparer") setPrep(d);
      if (d.codesSecours) setCodes(d.codesSecours);
      if (action === "activer") { await update({ a2faActivee: true }); toast.success("Double authentification activée."); setPrep(null); }
      if (action === "desactiver") toast.success("Double authentification désactivée.");
      setCode(""); charger();
    } finally { setOccupe(false); }
  };

  const champCode = (
    <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9A-Fa-f-]/g, "").slice(0, 11))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="w-36 rounded-lg border border-border bg-background px-3 py-2 text-center font-mono text-lg tracking-widest" />
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><ShieldCheck /> Double authentification</h1>
        <p className="page-subtitle">En plus du mot de passe, un code à 6 chiffres affiché par une application sur votre téléphone (Google Authenticator, Microsoft Authenticator, 2FAS…). Un mot de passe volé ne suffit plus pour entrer.</p>
      </div>
      {etat?.obligatoire && !etat.actif && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-[#78350F]">Obligatoire pour les administrateurs du cabinet : activez-la pour accéder au reste de l&apos;application.</div>}

      {etat?.actif ? (
        <div className="apix-card space-y-4 p-5">
          <p className="flex items-center gap-2 font-semibold text-[#065F46]"><CheckCircle2 size={18} /> Active depuis le {etat.activeLe ? new Date(etat.activeLe).toLocaleDateString("fr-FR") : "—"} · {etat.codesRestants} code(s) de secours restant(s)</p>
          <p className="text-sm text-muted-foreground">Pour générer de nouveaux codes de secours ou désactiver, saisissez le code actuel de votre application.</p>
          <div className="flex flex-wrap items-center gap-3">
            {champCode}
            <button disabled={occupe || code.length < 6} onClick={() => appel("codes")} className="apix-btn-primary disabled:opacity-50">Nouveaux codes de secours</button>
            {!etat.obligatoire && <button disabled={occupe || code.length < 6} onClick={() => appel("desactiver")} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">Désactiver</button>}
          </div>
        </div>
      ) : !prep ? (
        <div className="apix-card space-y-3 p-5">
          <p className="flex items-center gap-2 font-semibold"><Smartphone size={18} /> Il vous faut une application d&apos;authentification sur votre téléphone.</p>
          <p className="text-sm text-muted-foreground">Gratuite : Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis. L&apos;activation prend deux minutes.</p>
          <button disabled={occupe} onClick={() => appel("preparer")} className="apix-btn-primary inline-flex items-center gap-2">{occupe && <Loader2 size={16} className="animate-spin" />} Commencer</button>
        </div>
      ) : (
        <div className="apix-card space-y-5 p-5 text-sm">
          <div>
            <p className="font-semibold">1. Ajoutez le compte dans l&apos;application</p>
            <p className="mt-1 text-muted-foreground">Sur le téléphone, touchez le lien ci-dessous ; ou, dans l&apos;application, choisissez « Saisir une clé » et tapez la clé.</p>
            <a href={prep.lien} className="mt-2 inline-block font-semibold text-primary underline">Ajouter à mon application (téléphone)</a>
            <div className="mt-2 flex items-center gap-2"><code className="rounded bg-muted px-3 py-2 font-mono text-base">{prep.secret}</code><button onClick={() => { navigator.clipboard.writeText(prep.secret.replace(/\s/g, "")); toast.success("Clé copiée"); }} className="rounded border border-border p-2" aria-label="Copier la clé"><Copy size={14} /></button></div>
            <p className="mt-1 text-xs text-muted-foreground">Compte : {etat?.email} · type : basé sur le temps</p>
          </div>
          <div>
            <p className="font-semibold">2. Saisissez le code affiché</p>
            <div className="mt-2 flex items-center gap-3">{champCode}<button disabled={occupe || code.length !== 6} onClick={() => appel("activer")} className="apix-btn-primary disabled:opacity-50">Activer</button></div>
          </div>
        </div>
      )}

      {codes && (
        <div className="apix-card space-y-3 border-2 border-primary p-5">
          <p className="flex items-center gap-2 font-semibold"><KeyRound size={18} /> Vos codes de secours — notez-les maintenant</p>
          <p className="text-sm text-muted-foreground">Chaque code sert une seule fois si vous perdez votre téléphone. Ils ne seront plus jamais affichés. Rangez-les hors de l&apos;ordinateur (papier, coffre-fort de mots de passe).</p>
          <div className="grid grid-cols-2 gap-2 font-mono text-base sm:grid-cols-5">{codes.map((c) => <span key={c} className="rounded bg-muted px-2 py-1 text-center">{c}</span>)}</div>
          <button onClick={() => { navigator.clipboard.writeText(codes.join("\n")); toast.success("Codes copiés"); }} className="rounded-lg border border-border px-3 py-2 text-sm">Copier les codes</button>
        </div>
      )}
    </div>
  );
}

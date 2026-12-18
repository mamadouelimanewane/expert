"use client";

import { use, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Paperclip, ShieldCheck } from "lucide-react";

// Page du tiers circularisé : il confirme le solde soumis ou indique le sien,
// peut joindre son relevé, et sa réponse part directement au cabinet.

type Info = { cabinet: string; entite: string; tiers: string; type: string; objet: string; dateArrete: string; soldeAttendu: number | null; message: string | null; repondue: boolean; reponseAt: string | null };
const VERT = "#006B3F";
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

export default function ConfirmationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<Info | null>(null);
  const [erreur, setErreur] = useState("");
  const [accord, setAccord] = useState<"oui" | "non" | "">("");
  const [solde, setSolde] = useState("");
  const [nom, setNom] = useState("");
  const [fonction, setFonction] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState("");
  const [fini, setFini] = useState(false);

  useEffect(() => {
    fetch(`/api/externe/confirmation/${token}`).then(async (r) => { const d = await r.json(); if (!r.ok) setErreur(d.error); else setInfo(d); }).catch(() => setErreur("Connexion impossible."));
  }, [token]);

  const envoyer = async () => {
    setOccupe(true); setMessage("");
    const fd = new FormData();
    fd.append("accord", accord); fd.append("solde", solde); fd.append("nom", nom); fd.append("fonction", fonction); fd.append("commentaire", commentaire);
    if (fichier) fd.append("fichier", fichier);
    try {
      const r = await fetch(`/api/externe/confirmation/${token}`, { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) setMessage(d.error || "Envoi impossible."); else setFini(true);
    } finally { setOccupe(false); }
  };

  const champ = "mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A]";
  return (
    <main className="min-h-screen bg-[#F1F5F9] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
        {erreur ? <p className="font-semibold text-[#B91C1C]">{erreur}</p> : !info ? <Loader2 className="animate-spin text-[#64748B]" /> : (fini || info.repondue) ? (
          <div className="text-[#065F46]"><p className="flex items-center gap-2 text-lg font-bold"><CheckCircle2 /> Réponse transmise au cabinet</p><p className="mt-2 text-sm">Merci. Votre réponse a été enregistrée et scellée{info.reponseAt ? ` le ${new Date(info.reponseAt).toLocaleString("fr-FR")}` : ""}.</p></div>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Demande de confirmation · {info.cabinet}</p>
            <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{info.entite}</h1>
            <p className="mt-1 text-sm text-[#475569]">Adressée à <strong>{info.tiers}</strong> ({info.type}) — {info.objet}, au <strong>{new Date(info.dateArrete).toLocaleDateString("fr-FR")}</strong>.</p>
            {info.message && <p className="mt-3 rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#334155] whitespace-pre-wrap">{info.message}</p>}
            {info.soldeAttendu != null && <p className="mt-4 rounded-xl border border-[#E2E8F0] p-4 text-[#0F172A]">Solde selon les livres de l&apos;entité : <strong>{fcfa(info.soldeAttendu)}</strong></p>}

            <div className="mt-5 space-y-3">
              {info.soldeAttendu != null && (
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setAccord("oui")} className={`rounded-lg border px-4 py-2.5 text-sm font-semibold ${accord === "oui" ? "text-[#FFFFFF]" : "text-[#0F172A] border-[#CBD5E1]"}`} style={accord === "oui" ? { background: VERT, borderColor: VERT } : undefined}>Je confirme ce solde</button>
                  <button onClick={() => setAccord("non")} className={`rounded-lg border px-4 py-2.5 text-sm font-semibold ${accord === "non" ? "bg-[#B45309] text-[#FFFFFF] border-[#B45309]" : "text-[#0F172A] border-[#CBD5E1]"}`}>Le solde est différent</button>
                </div>
              )}
              {(accord === "non" || info.soldeAttendu == null) && (
                <label className="block"><span className="text-sm font-semibold text-[#334155]">Solde que vous constatez (FCFA)</span><input inputMode="decimal" value={solde} onChange={(e) => setSolde(e.target.value)} className={champ} /></label>
              )}
              <label className="block"><span className="text-sm font-semibold text-[#334155]">Observations (litiges, engagements, garanties, écarts expliqués)</span><textarea rows={4} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} className={champ} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="text-sm font-semibold text-[#334155]">Votre nom</span><input value={nom} onChange={(e) => setNom(e.target.value)} className={champ} /></label>
                <label className="block"><span className="text-sm font-semibold text-[#334155]">Fonction</span><input value={fonction} onChange={(e) => setFonction(e.target.value)} className={champ} /></label>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold" style={{ color: VERT }}>
                <Paperclip size={16} /> {fichier ? fichier.name : "Joindre un relevé ou une attestation (facultatif)"}
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xls,.xlsx" className="hidden" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
              </label>
              <button disabled={occupe || nom.trim().length < 3 || (info.soldeAttendu != null && !accord)} onClick={envoyer} className="block rounded-lg px-5 py-3 font-bold text-[#FFFFFF] disabled:opacity-40" style={{ background: VERT }}>
                {occupe ? <Loader2 className="inline animate-spin" size={18} /> : "Envoyer ma réponse au cabinet"}
              </button>
              {message && <p className="text-sm font-medium text-[#B91C1C]">{message}</p>}
            </div>
            <p className="mt-8 flex items-start gap-2 text-xs text-[#64748B]"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> Votre réponse est transmise directement au cabinet d&apos;audit, sans passer par l&apos;entité, et scellée par une empreinte numérique.</p>
          </>
        )}
      </div>
      <p className="mt-4 text-center text-xs text-[#94A3B8]">Confirmations externes · Cabinet 360</p>
    </main>
  );
}

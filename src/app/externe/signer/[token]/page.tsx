"use client";

import { use, useEffect, useState } from "react";
import { CheckCircle2, FileText, Loader2, Mail, PenLine, ShieldCheck, XCircle } from "lucide-react";

// Page du signataire : il lit le document, reçoit un code par e-mail, saisit
// son nom et le code, puis signe. Aucun compte à créer.

type Info = {
  titre: string; objet: string; cabinet: string; signataire: string; email: string;
  etat: "ENVOYEE" | "SIGNEE" | "REFUSEE" | "ANNULEE" | "EXPIREE";
  texte: string | null; avecFichier: boolean; empreinte: string; expireAt: string; signeeAt: string | null;
  consentement: string; mention: string; sceau: string | null;
};

const VERT = "#006B3F";

export default function SignerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<Info | null>(null);
  const [erreur, setErreur] = useState("");
  const [nom, setNom] = useState("");
  const [code, setCode] = useState("");
  const [accord, setAccord] = useState(false);
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState("");
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState("");

  const charger = () => fetch(`/api/externe/signature/${token}`).then(async (r) => {
    const d = await r.json();
    if (!r.ok) setErreur(d.error || "Lien invalide."); else setInfo(d);
  }).catch(() => setErreur("Connexion impossible."));
  useEffect(() => { charger(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const envoyer = async (corps: Record<string, unknown>) => {
    setOccupe(true); setMessage("");
    try {
      const r = await fetch(`/api/externe/signature/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const d = await r.json();
      if (!r.ok) { setMessage(d.error || "Erreur."); return null; }
      return d;
    } finally { setOccupe(false); }
  };

  if (erreur) return <Cadre><p className="text-[#B91C1C] font-semibold">{erreur}</p></Cadre>;
  if (!info) return <Cadre><Loader2 className="animate-spin text-[#64748B]" /></Cadre>;

  return (
    <Cadre>
      <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{info.cabinet} · {info.objet}</p>
      <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{info.titre}</h1>
      <p className="mt-1 text-sm text-[#475569]">Signataire : <strong>{info.signataire}</strong></p>

      <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
        {info.avecFichier ? (
          <a href={`/api/externe/signature/${token}/document`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold" style={{ color: VERT }}>
            <FileText size={18} /> Lire le document avant de signer
          </a>
        ) : (
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap text-sm text-[#1E293B] font-sans">{info.texte}</pre>
        )}
        <p className="mt-2 break-all text-[11px] text-[#64748B]">Empreinte SHA-256 du document : {info.empreinte}</p>
      </div>

      {info.etat === "SIGNEE" && (
        <div className="mt-6 rounded-xl bg-[#ECFDF5] p-4 text-[#065F46]">
          <p className="flex items-center gap-2 font-bold"><CheckCircle2 size={20} /> Document signé le {new Date(info.signeeAt!).toLocaleString("fr-FR")}</p>
          {info.sceau && <p className="mt-1 break-all text-xs">Sceau du dossier de preuve : {info.sceau}</p>}
          <p className="mt-2 text-xs">Conservez le document : son empreinte ci-dessus prouve qu'il est identique à celui que vous avez signé.</p>
        </div>
      )}
      {info.etat === "REFUSEE" && <Etat icone={<XCircle size={20} />} texte="Vous avez refusé ce document. Le cabinet en a été informé." />}
      {info.etat === "ANNULEE" && <Etat icone={<XCircle size={20} />} texte="Le cabinet a annulé cette demande." />}
      {info.etat === "EXPIREE" && <Etat icone={<XCircle size={20} />} texte="Ce lien a expiré. Demandez un nouveau lien au cabinet." />}

      {info.etat === "ENVOYEE" && !refus && (
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-[#334155]">Votre nom complet</span>
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder={info.signataire} className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A]" />
          </label>

          <div>
            <button disabled={occupe} onClick={async () => { const d = await envoyer({ action: "code" }); if (d) { setCodeEnvoye(true); setMessage(`Code envoyé à ${d.email}. Il est valable 10 minutes.`); } }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F172A]">
              <Mail size={16} /> {codeEnvoye ? "Renvoyer un code" : `Recevoir mon code à ${info.email}`}
            </button>
          </div>

          {codeEnvoye && (
            <label className="block">
              <span className="text-sm font-semibold text-[#334155]">Code reçu par e-mail</span>
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6 chiffres"
                className="mt-1 w-40 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2.5 text-lg tracking-[0.3em] text-[#0F172A]" />
            </label>
          )}

          <label className="flex items-start gap-2 text-sm text-[#334155]">
            <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} className="mt-1" />
            <span>{info.consentement}</span>
          </label>

          <div className="flex flex-wrap gap-3">
            <button disabled={occupe || !codeEnvoye || code.length !== 6 || !accord || nom.trim().length < 3}
              onClick={async () => { const d = await envoyer({ action: "signer", nom, code, consentement: true }); if (d) charger(); }}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-3 font-bold text-[#FFFFFF] disabled:opacity-40" style={{ background: VERT }}>
              {occupe ? <Loader2 size={18} className="animate-spin" /> : <PenLine size={18} />} Signer le document
            </button>
            <button onClick={() => setRefus(true)} className="rounded-lg px-4 py-3 text-sm font-semibold text-[#B91C1C]">Refuser de signer</button>
          </div>
        </div>
      )}

      {info.etat === "ENVOYEE" && refus && (
        <div className="mt-6 space-y-3">
          <textarea value={motif} onChange={(e) => setMotif(e.target.value)} rows={3} placeholder="Motif du refus (le cabinet le recevra)" className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-3 text-[#0F172A]" />
          <div className="flex gap-3">
            <button disabled={occupe || !motif.trim()} onClick={async () => { const d = await envoyer({ action: "refuser", motif }); if (d) charger(); }} className="rounded-lg bg-[#B91C1C] px-4 py-2.5 font-semibold text-[#FFFFFF] disabled:opacity-40">Confirmer le refus</button>
            <button onClick={() => setRefus(false)} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-[#334155]">Revenir</button>
          </div>
        </div>
      )}

      {message && <p className="mt-4 text-sm font-medium text-[#334155]">{message}</p>}

      <p className="mt-8 flex items-start gap-2 text-xs text-[#64748B]"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> {info.mention} Lien valable jusqu'au {new Date(info.expireAt).toLocaleDateString("fr-FR")}.</p>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#F1F5F9] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-[#FFFFFF] p-6 shadow-sm sm:p-8">{children}</div>
      <p className="mt-4 text-center text-xs text-[#94A3B8]">Signature électronique · Cabinet 360</p>
    </main>
  );
}

function Etat({ icone, texte }: { icone: React.ReactNode; texte: string }) {
  return <p className="mt-6 flex items-center gap-2 rounded-xl bg-[#F1F5F9] p-4 font-semibold text-[#334155]">{icone} {texte}</p>;
}

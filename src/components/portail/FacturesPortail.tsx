"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Receipt, Smartphone } from "lucide-react";

// Honoraires du client : factures émises, réglées ou à payer, et paiement en
// un clic (Wave, Orange Money, carte) quand le cabinet l'a activé.

type Facture = { id: string; invoiceNumber: string; issueDate: string; dueDate: string; paidDate: string | null; total: number; status: "SENT" | "OVERDUE" | "PAID" };
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (d: string) => new Date(d).toLocaleDateString("fr-FR");

export function FacturesPortail({ token, accent, onChange }: { token: string; accent: string; onChange?: (n: number) => void }) {
  const [factures, setFactures] = useState<Facture[] | null>(null);
  const [enLigne, setEnLigne] = useState(false);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const retour = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("paiement") : null;

  useEffect(() => {
    fetch(`/api/portal/factures?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => {
      setFactures(j.factures ?? []); setEnLigne(!!j.paiementEnLigne);
      onChange?.((j.factures ?? []).filter((x: Facture) => x.status !== "PAID").length);
    }).catch(() => setFactures([]));
  }, [token, onChange]);

  const payer = async (f: Facture) => {
    setOccupe(f.id); setMessage("");
    try {
      const r = await fetch("/api/portal/factures", { method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token }, body: JSON.stringify({ invoiceId: f.id }) });
      const j = await r.json();
      if (!r.ok) { setMessage(j.error || "Paiement impossible."); return; }
      if (j.lien) window.location.href = j.lien;
      else setMessage(j.instructions || "Suivez les instructions reçues sur votre téléphone pour valider le paiement.");
    } finally { setOccupe(null); }
  };

  const carte = "rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5";
  if (!factures) return <div className={carte}><Loader2 className="w-5 h-5 animate-spin text-[#64748B]" /></div>;
  const aPayer = factures.filter((f) => f.status !== "PAID");
  const total = aPayer.reduce((s, f) => s + f.total, 0);

  return (
    <div className="space-y-4">
      {retour === "ok" && <p className="rounded-xl bg-[#ECFDF5] p-3 text-sm font-semibold text-[#047857]">Paiement enregistré. La facture passera « réglée » dès la confirmation de l'opérateur.</p>}
      {retour === "echec" && <p className="rounded-xl bg-[#FEF2F2] p-3 text-sm font-semibold text-[#B91C1C]">Le paiement n'a pas abouti. Vous pouvez réessayer.</p>}
      <div className={carte}>
        <h3 className="flex items-center gap-2 font-bold text-[#0F172A]"><Receipt className="w-4 h-4" style={{ color: accent }} />Honoraires à régler</h3>
        {aPayer.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-[#047857]"><CheckCircle2 className="w-4 h-4" />Vous êtes à jour de vos honoraires.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-[#475569]">{aPayer.length} facture{aPayer.length > 1 ? "s" : ""} · {fcfa(total)}{enLigne ? " · paiement par Wave, Orange Money ou carte" : ""}</p>
            <ul className="mt-3 divide-y divide-[#F1F5F9]">
              {aPayer.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span>
                    <b>{f.invoiceNumber}</b> — {fcfa(f.total)}
                    <span className={`ml-2 text-xs ${f.status === "OVERDUE" ? "text-[#B91C1C] font-semibold" : "text-[#64748B]"}`}>{f.status === "OVERDUE" ? "en retard, " : ""}échéance {dateFr(f.dueDate)}</span>
                  </span>
                  {enLigne && (
                    <button disabled={!!occupe} onClick={() => payer(f)} className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>
                      {occupe === f.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Smartphone className="w-3.5 h-3.5" />}Payer maintenant
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {!enLigne && <p className="mt-2 text-xs text-[#64748B]">Le paiement en ligne n'est pas encore activé par votre cabinet : réglez selon les modalités indiquées sur la facture.</p>}
          </>
        )}
        {message && <p className="mt-3 text-sm font-medium text-[#334155]">{message}</p>}
      </div>
      {factures.some((f) => f.status === "PAID") && (
        <div className={carte}>
          <h3 className="font-bold text-[#0F172A]">Factures réglées</h3>
          <ul className="mt-2 divide-y divide-[#F1F5F9]">
            {factures.filter((f) => f.status === "PAID").map((f) => (
              <li key={f.id} className="flex justify-between py-2 text-sm"><span>{f.invoiceNumber}</span><span className="text-[#64748B]">{fcfa(f.total)} · réglée{f.paidDate ? ` le ${dateFr(f.paidDate)}` : ""}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

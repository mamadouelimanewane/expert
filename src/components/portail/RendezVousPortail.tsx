"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";

// Onglet « Rendez-vous » du portail : le client choisit un créneau libre ; les documents à apporter s'affichent.

type Objet = { cle: string; libelle: string; documents: string[] };
type Donnees = { actif: boolean; dureeMinutes?: number; lieu?: string; objets?: Objet[]; creneaux?: string[]; aVenir: { id: string; title: string; startTime: string; location: string | null }[] };
const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export function RendezVousPortail({ token, accent }: { token: string; accent: string }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [objet, setObjet] = useState("");
  const [creneau, setCreneau] = useState("");
  const [precision, setPrecision] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; texte: string; documents?: string[] } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const charger = useCallback(() => { fetch(`/api/portal/rdv?token=${encodeURIComponent(token)}`).then((r) => r.json()).then(setD).catch(() => setD({ actif: false, aVenir: [] })); }, [token]);
  useEffect(() => { charger(); }, [charger]);

  const reserver = async () => {
    if (!objet || !creneau) return setMessage({ ok: false, texte: "Choisissez l'objet et le créneau." });
    setEnvoi(true);
    try {
      const r = await fetch("/api/portal/rdv", { method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token }, body: JSON.stringify({ debut: creneau, objet, precision }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMessage({ ok: false, texte: j.error || "La réservation a échoué." });
      else { setMessage({ ok: true, texte: `Rendez-vous confirmé le ${jour(creneau)} à ${heure(creneau)}.`, documents: j.documents }); setCreneau(""); setPrecision(""); }
      charger();
    } finally { setEnvoi(false); }
  };

  if (!d) return <p className="text-sm text-[#64748B]">Chargement…</p>;
  const parJour = new Map<string, string[]>();
  for (const c of d.creneaux ?? []) { const k = c.slice(0, 10); parJour.set(k, [...(parJour.get(k) ?? []), c]); }
  const choisi = d.objets?.find((o) => o.cle === objet);

  return (
    <div className="space-y-5">
      {d.aVenir.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <h2 className="mb-2 font-bold">Vos prochains rendez-vous</h2>
          <ul className="space-y-1 text-sm">{d.aVenir.map((r) => <li key={r.id} className="flex items-center gap-2"><CalendarCheck className="h-4 w-4" style={{ color: accent }} />{jour(r.startTime)} à {heure(r.startTime)} — {r.title}{r.location ? ` (${r.location})` : ""}</li>)}</ul>
        </section>
      )}
      {message && <p className={`rounded-lg p-3 text-sm ${message.ok ? "bg-[#ECFDF5] text-[#065F46]" : "bg-[#FEF2F2] text-[#991B1B]"}`}>{message.texte}{message.documents?.length ? <><br />Merci d&apos;apporter : {message.documents.join(", ")}.</> : null}</p>}
      {!d.actif ? <p className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-sm text-[#475569]">La prise de rendez-vous en ligne n&apos;est pas ouverte par votre cabinet : contactez-le par la messagerie.</p> : (
        <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <h2 className="font-bold">Prendre rendez-vous</h2>
          <label className="block text-sm font-semibold">Objet
            <select className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" value={objet} onChange={(e) => setObjet(e.target.value)}><option value="">Choisir…</option>{d.objets?.map((o) => <option key={o.cle} value={o.cle}>{o.libelle}</option>)}</select>
          </label>
          {choisi && choisi.documents.length > 0 && <p className="text-xs text-[#475569]">À apporter : {choisi.documents.join(", ")}.</p>}
          {parJour.size === 0 ? <p className="text-sm text-[#475569]">Aucun créneau libre pour le moment.</p> : (
            <div className="space-y-3">
              {[...parJour.entries()].map(([k, l]) => (
                <div key={k}><p className="mb-1 text-sm font-semibold capitalize">{jour(l[0])}</p>
                  <div className="flex flex-wrap gap-2">{l.map((c) => <button key={c} onClick={() => setCreneau(c)} className="rounded-lg border px-3 py-1.5 text-sm font-semibold" style={creneau === c ? { background: accent, color: "#FFFFFF", borderColor: accent } : { borderColor: "#CBD5E1" }}>{heure(c)}</button>)}</div>
                </div>
              ))}
            </div>
          )}
          <label className="block text-sm font-semibold">Précisions (facultatif)<textarea className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" rows={2} value={precision} onChange={(e) => setPrecision(e.target.value)} maxLength={1000} /></label>
          <button disabled={envoi || !objet || !creneau} onClick={reserver} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>{envoi ? "Réservation…" : `Réserver${d.dureeMinutes ? ` (${d.dureeMinutes} min)` : ""}`}</button>
          {d.lieu && <p className="text-xs text-[#64748B]">Lieu : {d.lieu}</p>}
        </section>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, FileSignature, Loader2, Shield, XCircle } from "lucide-react";
import { FREQUENCES, type LigneProposition } from "@/lib/propositions/regles";

type Donnees = {
  titre: string; lignes: LigneProposition[]; conditions: string | null; revalorisationPct: number | null;
  totaux: { annuelHT: number; ponctuelHT: number; mensuelEquivalentHT: number; premiereAnneeHT: number; premiereAnneeTTC: number };
  statut: string; expiree: boolean; accepteeAt: string | null; signataire: string | null; validiteJusquau: string | null;
  cabinet: { nom: string; raisonSociale: string | null; adresse: string | null; ville: string | null; email: string | null; phone: string | null; numeroOrdre: string | null };
  client: string;
};
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const VERT = "#006B3F";

/** Proposition commerciale en ligne : lecture et acceptation par le client. */
export default function PropositionPublique() {
  const token = String(useParams()?.token ?? "");
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [signataire, setSignataire] = useState("");
  const [accepte, setAccepte] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(() => {
    fetch(`/api/portal/proposition/${token}`).then((r) => r.json()).then((j) => (j.error ? setErreur(j.error) : setD(j))).catch(() => setErreur("Impossible de charger la proposition."));
  }, [token]);
  useEffect(() => { if (token) charger(); }, [token, charger]);

  const accepter = async () => {
    setEnvoi(true); setMessage(null);
    try {
      const r = await fetch(`/api/portal/proposition/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signataire, accepte }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Acceptation impossible.");
      charger();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Erreur"); } finally { setEnvoi(false); }
  };

  if (erreur) return <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-8"><div className="max-w-md rounded-2xl border border-[#FECACA] bg-[#FFFFFF] p-10 text-center"><XCircle className="mx-auto h-12 w-12 text-[#DC2626]" /><p className="mt-3 text-[#0F172A]">{erreur}</p></div></div>;
  if (!d) return <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]"><Loader2 className="h-10 w-10 animate-spin" style={{ color: VERT }} /></div>;
  const nomCabinet = d.cabinet.raisonSociale || d.cabinet.nom;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header style={{ background: VERT }}>
        <div className="mx-auto max-w-3xl px-6 py-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#FFFFFF] opacity-80">Proposition d&apos;accompagnement</p>
          <h1 className="text-2xl font-bold text-[#FFFFFF]">{d.titre}</h1>
          <p className="text-sm text-[#FFFFFF] opacity-90">{nomCabinet} pour {d.client}</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-6 py-8">
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <h2 className="font-bold">Prestations proposées</h2>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {d.lignes.map((l, i) => (
                <tr key={i} className="border-t border-[#F1F5F9] align-top">
                  <td className="py-3 pr-3"><p className="font-semibold">{l.designation}</p>{l.description && <p className="text-xs text-[#64748B]">{l.description}</p>}</td>
                  <td className="whitespace-nowrap py-3 text-right font-semibold">{fcfa(l.montantHT)} HT</td>
                  <td className="whitespace-nowrap py-3 pl-2 text-xs text-[#64748B]">{FREQUENCES[l.frequence].libelle}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[["Soit par mois (équivalent)", fcfa(d.totaux.mensuelEquivalentHT) + " HT"], ["Prestations ponctuelles", fcfa(d.totaux.ponctuelHT) + " HT"], ["Première année TTC", fcfa(d.totaux.premiereAnneeTTC)]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-[#F8FAFC] p-3"><p className="text-xs text-[#64748B]">{l}</p><p className="font-bold">{v}</p></div>
            ))}
          </div>
          {d.revalorisationPct && <p className="mt-3 text-xs text-[#64748B]">Honoraires récurrents revalorisés de {d.revalorisationPct} % à chaque date anniversaire.</p>}
          {d.conditions && <p className="mt-3 whitespace-pre-line text-sm text-[#334155]">{d.conditions}</p>}
        </section>

        {d.statut === "SIGNED" ? (
          <section className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#047857]" />
            <p className="mt-2 font-bold text-[#065F46]">Proposition acceptée{d.signataire ? ` par ${d.signataire}` : ""}{d.accepteeAt ? ` le ${new Date(d.accepteeAt).toLocaleDateString("fr-FR")}` : ""}.</p>
            <p className="text-sm text-[#065F46]">Votre lettre de mission est enregistrée ; le cabinet revient vers vous pour démarrer.</p>
          </section>
        ) : d.expiree ? (
          <section className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-6 text-center text-[#92400E]">Cette proposition a expiré. Contactez le cabinet pour une proposition à jour.</section>
        ) : (
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <h2 className="flex items-center gap-2 font-bold"><FileSignature className="h-5 w-5" style={{ color: VERT }} /> Accepter la proposition</h2>
            {d.validiteJusquau && <p className="text-xs text-[#64748B]">Valable jusqu&apos;au {new Date(d.validiteJusquau).toLocaleDateString("fr-FR")}.</p>}
            <label className="mt-4 block text-sm">Nom et qualité du signataire
              <input value={signataire} onChange={(e) => setSignataire(e.target.value)} placeholder="Ex. Awa Ndiaye, gérante" className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2" />
            </label>
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} className="mt-1" />
              <span>J&apos;accepte cette proposition, qui vaut lettre de mission, et autorise {nomCabinet} à émettre les factures correspondantes.</span>
            </label>
            {message && <p className="mt-2 text-sm text-[#B91C1C]">{message}</p>}
            <button onClick={accepter} disabled={envoi || !accepte || signataire.trim().length < 3} className="mt-4 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold text-[#FFFFFF] disabled:opacity-50" style={{ background: VERT }}>
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />}Accepter et signer
            </button>
          </section>
        )}
      </main>
      <footer className="border-t border-[#E2E8F0] py-5 text-center text-[11px] text-[#64748B]"><Shield className="mr-1 inline h-3 w-3" />Lien personnel — l&apos;acceptation est horodatée et scellée par une empreinte numérique. {nomCabinet}{d.cabinet.numeroOrdre ? ` — inscrit à l'Ordre n° ${d.cabinet.numeroOrdre}` : ""}.</footer>
    </div>
  );
}

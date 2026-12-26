"use client";

import { Fragment, use, useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Printer, Send, User, Award, ListChecks } from "lucide-react";
import { rubriquesBulletin, type BulletinEntree } from "@/lib/payroll/rubriques";
import { LEGISLATION_PAIE, type PaysSupporte } from "@/lib/payroll/engines";
import { cumulsAttestation } from "@/lib/payroll/espace-salarie";

// Espace salarié : bulletins de paie validés, attestation de salaire,
// demandes à l'employeur (congé, attestation, correction, avance).

type Bulletin = {
  id: string; periode: string; statutPaie: string; payeLe: string | null; modePaiement: string | null; creeLe: string; pays: string;
  baseSalary: number; absencesDays: number; overtimeHours: number; bonuses: number; transportAllowance: number; grossSalary: number; taxableIncome: number;
  employeeSocials: number; taxes: number; netSalary: number; netAPayer: number; retenues: { libelle: string; montant: number }[]; employerSocials: number; detail: Record<string, number> | null;
};
type Donnees = {
  salarie: { prenom: string; nom: string; poste: string | null; email: string | null; telephone: string | null; situation: string | null; enfants: number; cadre: boolean; modePaiement: string | null; banque: string | null; mobileMoney: string | null };
  employeur: { companyName: string | null; firstName: string | null; lastName: string | null; address: string | null; city: string | null; country: string; ninea: string | null; rccm: string | null; ifu: string | null } | null;
  types: Record<string, string>;
  bulletins: Bulletin[];
  demandes: { id: string; type: string; message: string; du: string | null; au: string | null; statut: string; reponse: string | null; createdAt: string }[];
};
const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const VERT = "#006B3F";

export default function EspaceSalariePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState("");
  const [onglet, setOnglet] = useState<"bulletins" | "attestation" | "demandes" | "infos">("bulletins");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [f, setF] = useState({ type: "CONGE", message: "", du: "", au: "" });
  const [message, setMessage] = useState("");

  const charger = () => fetch(`/api/externe/salarie/${token}`).then(async (r) => { const x = await r.json(); if (!r.ok) setErreur(x.error); else setD(x); }).catch(() => setErreur("Connexion impossible."));
  useEffect(() => { charger(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const employeur = d?.employeur ? (d.employeur.companyName || `${d.employeur.firstName ?? ""} ${d.employeur.lastName ?? ""}`.trim()) : "";
  const cumuls = useMemo(() => cumulsAttestation((d?.bulletins ?? []).map((b) => ({ periode: b.periode, brut: b.grossSalary, net: b.netSalary, creeLe: b.creeLe }))), [d]);

  const envoyer = async () => {
    setMessage("");
    const r = await fetch(`/api/externe/salarie/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const x = await r.json();
    if (!r.ok) setMessage(x.error); else { setMessage("Demande envoyée à votre employeur."); setF({ type: "CONGE", message: "", du: "", au: "" }); charger(); }
  };

  if (erreur) return <main className="min-h-screen bg-[#F1F5F9] p-8"><p className="mx-auto max-w-md rounded-xl bg-[#FFFFFF] p-6 font-semibold text-[#B91C1C]">{erreur}</p></main>;
  if (!d) return <main className="min-h-screen bg-[#F1F5F9] p-8"><Loader2 className="mx-auto animate-spin text-[#64748B]" /></main>;
  const bulletin = d.bulletins.find((b) => b.id === ouvert);
  const champ = "mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[#0F172A]";

  return (
    <main className="min-h-screen bg-[#F1F5F9] text-[#0F172A]">
      <style>{`@media print { .no-print { display: none !important; } body { background: #fff; } }`}</style>
      <header className="no-print" style={{ background: VERT }}>
        <div className="mx-auto max-w-3xl px-5 py-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF] opacity-80">Espace salarié · {employeur}</p>
          <h1 className="text-xl font-bold text-[#FFFFFF]">{d.salarie.prenom} {d.salarie.nom}</h1>
          {d.salarie.poste && <p className="text-xs text-[#FFFFFF] opacity-80">{d.salarie.poste}</p>}
        </div>
      </header>
      <nav className="no-print mx-auto mt-4 flex max-w-3xl gap-1 overflow-x-auto px-5">
        {([["bulletins", "Mes bulletins", FileText], ["attestation", "Attestation", Award], ["demandes", "Mes demandes", ListChecks], ["infos", "Mes informations", User]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => { setOnglet(k); setOuvert(null); }} className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-sm font-semibold ${onglet === k ? "border-transparent text-[#FFFFFF]" : "border-[#E2E8F0] bg-[#FFFFFF] text-[#334155]"}`} style={onglet === k ? { background: VERT } : undefined}><I className="h-4 w-4" />{l}</button>
        ))}
      </nav>

      <div className="mx-auto max-w-3xl space-y-4 px-5 py-6">
        {onglet === "bulletins" && !bulletin && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
            {d.bulletins.length === 0 ? <p className="text-sm text-[#64748B]">Aucun bulletin validé pour le moment.</p> : (
              <ul className="divide-y divide-[#F1F5F9]">{d.bulletins.map((b) => (
                <li key={b.id}><button onClick={() => setOuvert(b.id)} className="flex w-full items-center justify-between py-3 text-left text-sm hover:underline">
                  <span className="font-semibold">{b.periode}</span><span>Net payé : <b>{fmt(b.netAPayer ?? b.netSalary)} F CFA</b> <span className="text-xs text-[#64748B]">{b.statutPaie === "PAID" ? "· payé" : "· validé"}</span></span>
                </button></li>))}
              </ul>
            )}
          </div>
        )}

        {onglet === "bulletins" && bulletin && (() => {
          const entree: BulletinEntree = { pays: bulletin.pays, baseSalary: bulletin.baseSalary, absencesDays: bulletin.absencesDays, overtimeHours: bulletin.overtimeHours, bonuses: bulletin.bonuses, transportAllowance: bulletin.transportAllowance, grossSalary: bulletin.grossSalary, taxableIncome: bulletin.taxableIncome, socialSecurity: bulletin.employeeSocials, taxes: bulletin.taxes, netSalary: bulletin.netSalary, employerContributions: bulletin.employerSocials, detail: bulletin.detail };
          return (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-[12px]">
              <div className="no-print mb-3 flex justify-between"><button onClick={() => setOuvert(null)} className="text-sm font-semibold" style={{ color: VERT }}>← Tous mes bulletins</button><button onClick={() => window.print()} className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: VERT }}><Printer className="h-4 w-4" /> Imprimer / PDF</button></div>
              <div className="mb-3 flex justify-between border-b-2 border-[#0F172A] pb-2">
                <div><p className="text-base font-bold">{employeur}</p>{d.employeur?.ninea && <p>NINEA {d.employeur.ninea}</p>}</div>
                <div className="text-right"><p className="font-bold uppercase">Bulletin de paie</p><p>{bulletin.periode}</p><p className="text-[10px] text-[#64748B]">{LEGISLATION_PAIE[bulletin.pays as PaysSupporte] ?? bulletin.pays}</p></div>
              </div>
              <p className="mb-2"><b>{d.salarie.prenom} {d.salarie.nom}</b> — {d.salarie.poste ?? ""}</p>
              <table className="w-full border-collapse">
                <thead><tr className="bg-[#F1F5F9] text-[10px] uppercase"><th className="border border-[#CBD5E1] px-2 py-1 text-left">Rubrique</th><th className="border border-[#CBD5E1] px-2 py-1 text-right">Part salariale</th><th className="border border-[#CBD5E1] px-2 py-1 text-right">Part patronale</th></tr></thead>
                <tbody>{rubriquesBulletin(entree).map((s) => (
                  <Fragment key={s.titre}>
                    <tr><td colSpan={3} className="border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1 text-[10px] font-bold uppercase">{s.titre}</td></tr>
                    {s.rubriques.map((r) => <tr key={s.titre + r.code}><td className="border border-[#CBD5E1] px-2 py-1">{r.libelle}</td><td className="border border-[#CBD5E1] px-2 py-1 text-right tabular-nums">{r.salarie ? fmt(r.salarie) : ""}</td><td className="border border-[#CBD5E1] px-2 py-1 text-right tabular-nums">{r.employeur ? fmt(r.employeur) : ""}</td></tr>)}
                  </Fragment>
                ))}</tbody>
              </table>
              {(bulletin.retenues?.length ?? 0) > 0 && <div className="mt-3 text-right text-sm"><p>Net avant retenues : {fmt(bulletin.netSalary)} F CFA</p>{bulletin.retenues.map((r, i) => <p key={i}>{r.libelle} : -{fmt(r.montant)} F CFA</p>)}</div>}
              <p className="mt-3 text-right text-base font-bold">Net à payer : {fmt(bulletin.netAPayer ?? bulletin.netSalary)} F CFA</p>
              <p className="mt-2 text-[10px] text-[#64748B]">Bulletin établi par Cabinet 360. À conserver sans limitation de durée.</p>
            </div>
          );
        })()}

        {onglet === "attestation" && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-sm leading-relaxed">
            <div className="no-print mb-4 flex justify-end"><button onClick={() => window.print()} className="inline-flex items-center gap-1 font-semibold" style={{ color: VERT }}><Printer className="h-4 w-4" /> Imprimer / PDF</button></div>
            {cumuls.nombre === 0 ? <p className="text-[#64748B]">Aucun bulletin validé : l&apos;attestation sera disponible après votre première paie.</p> : <>
              <p className="text-lg font-bold">Relevé de salaires</p>
              <p className="mt-3">{employeur}{d.employeur?.ninea ? `, NINEA ${d.employeur.ninea}` : ""}{d.employeur?.address ? `, ${d.employeur.address}` : ""}{d.employeur?.city ? `, ${d.employeur.city}` : ""}.</p>
              <p className="mt-3">Salarié : <b>{d.salarie.prenom} {d.salarie.nom}</b>{d.salarie.poste ? `, ${d.salarie.poste}` : ""}.</p>
              <p className="mt-3">Sur les {cumuls.nombre} dernières paies validées (de {cumuls.premier} à {cumuls.dernier}) : salaire brut cumulé <b>{fmt(cumuls.brut)} F CFA</b>, salaire net cumulé <b>{fmt(cumuls.net)} F CFA</b>, soit un net mensuel moyen de <b>{fmt(cumuls.netMoyen)} F CFA</b>.</p>
              <p className="mt-6 text-xs text-[#64748B]">Relevé établi à partir des bulletins de paie validés, le {new Date().toLocaleDateString("fr-FR")}. Pour une attestation signée par l&apos;employeur (banque, ambassade), faites une demande dans l&apos;onglet « Mes demandes ».</p>
            </>}
          </div>
        )}

        {onglet === "demandes" && (
          <>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-3">
              <h2 className="font-bold">Nouvelle demande</h2>
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className={champ}>{Object.entries(d.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              {f.type === "CONGE" && <div className="grid grid-cols-2 gap-2"><label className="text-sm">Du<input type="date" value={f.du} onChange={(e) => setF({ ...f, du: e.target.value })} className={champ} /></label><label className="text-sm">Au<input type="date" value={f.au} onChange={(e) => setF({ ...f, au: e.target.value })} className={champ} /></label></div>}
              <textarea rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Précisez votre demande" className={champ} />
              <button onClick={envoyer} disabled={f.message.trim().length < 3} className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-[#FFFFFF] disabled:opacity-40" style={{ background: VERT }}><Send className="h-4 w-4" /> Envoyer</button>
              {message && <p className="text-sm font-medium">{message}</p>}
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
              <h2 className="font-bold">Mes demandes</h2>
              {d.demandes.length === 0 ? <p className="mt-2 text-sm text-[#64748B]">Aucune demande.</p> : <ul className="mt-2 divide-y divide-[#F1F5F9] text-sm">{d.demandes.map((x) => (
                <li key={x.id} className="py-2.5"><p><b>{d.types[x.type] ?? x.type}</b>{x.du ? ` · du ${x.du} au ${x.au}` : ""} — <span className={x.statut === "TRAITEE" ? "text-[#047857]" : x.statut === "REFUSEE" ? "text-[#B91C1C]" : "text-[#B45309]"}>{x.statut === "TRAITEE" ? "acceptée / traitée" : x.statut === "REFUSEE" ? "refusée" : "en attente"}</span></p><p className="text-[#475569]">{x.message}</p>{x.reponse && <p className="mt-1 text-[#0F172A]">Réponse : {x.reponse}</p>}</li>
              ))}</ul>}
            </div>
          </>
        )}

        {onglet === "infos" && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-sm space-y-1">
            <p><b>Poste :</b> {d.salarie.poste ?? "—"}</p>
            <p><b>Situation familiale :</b> {(d.salarie.situation ?? "—").toLowerCase()}, {d.salarie.enfants} enfant(s) à charge{d.salarie.cadre ? ", cadre" : ""}</p>
            <p><b>E-mail :</b> {d.salarie.email ?? "—"} · <b>Téléphone :</b> {d.salarie.telephone ?? "—"}</p>
            <p><b>Règlement du salaire :</b> {d.salarie.modePaiement ?? "—"}{d.salarie.banque ? ` (${d.salarie.banque})` : ""}{d.salarie.mobileMoney ? ` · ${d.salarie.mobileMoney}` : ""}</p>
            <p className="pt-3 text-[#64748B]">Une information est fausse (situation familiale, enfants, compte) ? Elle change votre impôt : faites une demande « Correction de mes informations ».</p>
          </div>
        )}
      </div>
      <p className="no-print pb-6 text-center text-xs text-[#94A3B8]">Espace salarié · Cabinet 360 · lien personnel, ne le partagez pas</p>
    </main>
  );
}

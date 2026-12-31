export const dynamic = 'force-dynamic';

import React, { Suspense } from "react";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { TaxDeclaration, Client } from "@prisma/client";
import { AuditService } from "@/lib/audit";
import { AuthService } from "@/lib/auth";
import { TodayWorkspace } from "@/components/dashboard/TodayWorkspace";
import { SignauxPortefeuille } from "@/components/dashboard/SignauxPortefeuille";
import { MiseEnRoute } from "@/components/dashboard/MiseEnRoute";
import { LayoutGrid, ArrowRight } from "lucide-react";
import { prismaSystem } from "@/lib/prisma";


// ─────────────────────────────────────────────────────────────────────────────
// Hub principal du cabinet — c'est la page réelle vers laquelle /login
// redirige après connexion (voir router.push("/bi") dans src/app/login/
// page.tsx). Reprend le même contenu que /dashboard, qui devient un simple
// redirect ici pour éviter de maintenir deux copies du même Hub.
// ─────────────────────────────────────────────────────────────────────────────

type TaxDeclarationWithClient = TaxDeclaration & { client: Client | null };

// Fuseau de référence du cabinet (UTC+0, Dakar) : évite tout écart entre
// l'heure rendue côté serveur (Vercel, UTC) et celle du navigateur.
const TZ = "Africa/Dakar";


export default async function BusinessIntelligencePage() {
  const session = await AuthService.getSession();
  const cid = session?.cabinetId && /^[0-9a-fA-F]{24}$/.test(session.cabinetId) ? session.cabinetId : null;

  // Chiffres du jour, tous filtrés sur le cabinet de la session.
  let echeances: TaxDeclarationWithClient[] = [];
  let recentLogs: any[] = [];
  const k = { sous7: 0, demain: 0, pieces: 0, brouillons: 0, dossiersBrouillon: 0, retardMontant: 0, retardNombre: 0 };
  if (cid) {
    const maintenant = new Date();
    const dans7 = new Date(maintenant.getTime() + 7 * 86_400_000);
    const demain = new Date(maintenant.getTime() + 86_400_000);
    const ouvertes = { cabinetId: cid, status: { in: ["DRAFT", "PENDING", "REJECTED"] as ("DRAFT" | "PENDING" | "REJECTED")[] } };
    const [liste, sous7, demainN, pieces, brouillons, dossiersB, retard, logs] = await Promise.all([
      prisma.taxDeclaration.findMany({ where: { ...ouvertes, dueDate: { gte: new Date(maintenant.getTime() - 30 * 86_400_000) } }, take: 6, orderBy: { dueDate: "asc" }, include: { client: true } }).catch(() => []),
      prismaSystem.taxDeclaration.count({ where: { ...ouvertes, dueDate: { gte: maintenant, lte: dans7 } } }).catch(() => 0),
      prismaSystem.taxDeclaration.count({ where: { ...ouvertes, dueDate: { gte: maintenant, lte: demain } } }).catch(() => 0),
      prismaSystem.clientRequest.count({ where: { cabinetId: cid, statut: "REPONSE_RECUE" } }).catch(() => 0),
      prismaSystem.ecritureComptable.count({ where: { cabinetId: cid, statut: "BROUILLON" } }).catch(() => 0),
      prismaSystem.ecritureComptable.groupBy({ by: ["clientId"], where: { cabinetId: cid, statut: "BROUILLON" } }).then((g) => g.length).catch(() => 0),
      prismaSystem.invoice.aggregate({ where: { cabinetId: cid, status: "OVERDUE" }, _sum: { total: true }, _count: { _all: true } }).catch(() => null),
      AuditService.getRecentLogs(5, cid).catch(() => []),
    ]);
    echeances = (liste || []) as TaxDeclarationWithClient[];
    Object.assign(k, { sous7, demain: demainN, pieces, brouillons, dossiersBrouillon: dossiersB, retardMontant: retard?._sum.total ?? 0, retardNombre: retard?._count._all ?? 0 });
    recentLogs = logs || [];
  }

  const prenom = session?.name?.split(" ")[0] || null;
  const heure = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: TZ }).format(new Date()));
  const salutation = heure < 18 ? "Bonjour" : "Bonsoir";
  const dateDuJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(new Date());
  const formatHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  const nombre = (n: number) => Math.round(n).toLocaleString("fr-FR");
  const resume = k.sous7 === 0 ? "Aucune échéance fiscale dans les 7 prochains jours." : `${k.sous7} échéance${k.sous7 > 1 ? "s" : ""} fiscale${k.sous7 > 1 ? "s" : ""} dans les 7 prochains jours${k.demain ? `, dont ${k.demain} demain` : ""}.`;
  const STATUT: Record<string, { libelle: string; ton: string }> = {
    DRAFT: { libelle: "À préparer", ton: "bg-slate-100 text-slate-700" },
    PENDING: { libelle: "En cours", ton: "bg-emerald-50 text-emerald-800" },
    REJECTED: { libelle: "À reprendre", ton: "bg-red-50 text-red-800" },
  };
  const tuiles = [
    { titre: "Échéances sous 7 jours", valeur: nombre(k.sous7), detail: k.demain ? `dont ${k.demain} demain` : "fiscales", alerte: k.demain > 0, href: "/fiscalite/calendrier-dossier" },
    { titre: "Pièces reçues à traiter", valeur: nombre(k.pieces), detail: "réponses des clients", alerte: false, href: "/demandes" },
    { titre: "Écritures à valider", valeur: nombre(k.brouillons), detail: k.dossiersBrouillon ? `sur ${k.dossiersBrouillon} dossier${k.dossiersBrouillon > 1 ? "s" : ""}` : "aucun brouillon", alerte: false, href: "/comptabilite/production" },
    { titre: "Honoraires en retard", valeur: `${nombre(k.retardMontant)}`, unite: "FCFA", detail: `${k.retardNombre} facture${k.retardNombre > 1 ? "s" : ""}`, alerte: k.retardNombre > 0, href: "/billing/recouvrement" },
  ];
  // Le journal enregistre des codes techniques : on les traduit pour l'affichage.
  const ACTIONS: Record<string, string> = { CREATE: "Création", UPDATE: "Modification", DELETE: "Suppression", LOGIN: "Connexion", EXPORT: "Export", VALIDATE: "Validation", SEND: "Envoi" };
  const CHAMPS: Record<string, string> = { companyName: "raison sociale", firstName: "prénom", lastName: "nom", email: "e-mail", phone: "téléphone", address: "adresse", city: "ville", portalEnabled: "portail", isActive: "statut", fiscalRegime: "régime fiscal", sector: "secteur" };
  const lisible = (t: string) => t.replace(/\b(companyName|firstName|lastName|email|phone|address|city|portalEnabled|isActive|fiscalRegime|sector)\b/g, (m) => CHAMPS[m] ?? m);
  const PARCOURS = [["Tenir la comptabilité d'un dossier", "/parcours#tenir-un-dossier"], ["Déclarer la TVA", "/parcours#declarer-la-tva"], ["Faire la paie du mois", "/parcours#faire-la-paie"], ["Clôturer l'exercice", "/parcours#cloturer-l-exercice"], ["Accueillir un nouveau client", "/parcours#nouveau-client"]];

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium capitalize text-muted-foreground">{dateDuJour}</p>
          <h1 className="page-title !mb-0 mt-1">{salutation}{prenom ? " " + prenom : ""}</h1>
          <p className="mt-1.5 text-[15px] text-slate-600 dark:text-slate-300">{resume}</p>
        </div>
        <Link href="/univers" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <LayoutGrid size={16} /> Tous les modules
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tuiles.map((t) => (
          <Link key={t.titre} href={t.href} className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#0b5e3c]/40 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-[13px] font-medium text-slate-500">{t.titre}</p>
            <p className="mt-1.5 text-[28px] font-extrabold leading-none tabular-nums text-slate-900 dark:text-slate-100">{t.valeur}{t.unite && <span className="ml-1.5 text-sm font-semibold text-slate-500">{t.unite}</span>}</p>
            <p className={`mt-2 text-xs font-semibold ${t.alerte ? "text-amber-700" : "text-slate-500"}`}>{t.detail}</p>
          </Link>
        ))}
      </div>

      {cid && (
        <Suspense fallback={null}>
          <MiseEnRoute cabinetId={cid} />
        </Suspense>
      )}

      {cid && (
        <Suspense fallback={<div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />}>
          <SignauxPortefeuille cabinetId={cid} />
        </Suspense>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Échéances fiscales à venir</h2>
            <Link href="/fiscalite/calendrier-dossier" className="text-[13px] font-semibold text-[#0b5e3c]">Calendrier complet</Link>
          </div>
          {echeances.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-slate-700"><th className="py-2 font-semibold">Dossier</th><th className="py-2 font-semibold">Déclaration</th><th className="py-2 font-semibold">Date limite</th><th className="py-2 text-right font-semibold">Statut</th></tr></thead>
                <tbody>
                  {echeances.map((d) => { const st = STATUT[d.status] ?? { libelle: d.status, ton: "bg-slate-100 text-slate-700" }; const passe = new Date(d.dueDate).getTime() < Date.now();
                    return (
                      <tr key={d.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                        <td className="py-3 font-semibold text-slate-900 dark:text-slate-100">{d.client?.companyName || [d.client?.firstName, d.client?.lastName].filter(Boolean).join(" ") || "Dossier"}</td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">{d.type} · {d.period}</td>
                        <td className={`py-3 tabular-nums ${passe ? "font-semibold text-red-700" : "text-slate-700 dark:text-slate-200"}`}>{format(new Date(d.dueDate), "d MMM yyyy", { locale: fr })}{passe ? " · dépassée" : ""}</td>
                        <td className="py-3 text-right"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.ton}`}>{st.libelle}</span></td>
                      </tr>
                    ); })}
                </tbody>
              </table>
            </div>
          ) : <p className="py-8 text-center text-sm text-slate-500">Aucune déclaration à préparer pour le moment.</p>}
        </section>

        <section className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">Je veux…</h2>
          {PARCOURS.map(([l, h]) => (
            <Link key={h} href={h} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#0b5e3c]/40 hover:bg-[#e8f2ed]/50 dark:border-slate-700 dark:text-slate-100">{l}<ArrowRight size={15} className="text-[#0b5e3c]" /></Link>
          ))}
          <Link href="/parcours" className="mt-1 text-[13px] font-semibold text-[#0b5e3c]">Tous les parcours guidés</Link>
        </section>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div><h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">Ma journée</h2><TodayWorkspace /></div>
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">Activité récente</h2>
          {recentLogs.length ? (
            <ul className="space-y-3">
              {recentLogs.map((a, i) => (
                <li key={i} className="border-l-2 border-[#0b5e3c]/30 pl-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{ACTIONS[a.action] ?? a.action}</p>
                  {a.details && <p className="text-xs text-slate-500">{lisible(a.details)}</p>}
                  <p className="mt-0.5 text-xs text-slate-400">{formatHeure.format(new Date(a.createdAt))} · {a.user?.firstName || "Système"}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Rien de nouveau aujourd&apos;hui.</p>}
        </section>
      </div>
    </div>
  );
}

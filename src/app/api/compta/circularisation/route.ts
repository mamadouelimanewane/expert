import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { isEmailSendConfigured } from "@/lib/email-send";
import { nouveauJeton } from "@/lib/signature/regles";
import { envoyerDemandeConfirmation } from "@/lib/audit/confirmations-serveur";

// Circularisation depuis le journal comptable : soldes des tiers et des banques à la date d'arrêté, sélection au-dessus d'un seuil,
// demandes de confirmation (page de réponse sécurisée du module d'audit) et rapprochement des réponses.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), date = u.searchParams.get("date") ?? "", seuil = Number(u.searchParams.get("seuil") ?? 0);
  if (!clientId || !OBJECT_ID.test(clientId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "clientId et date d'arrêté requis." }, { status: 400 });
  const arrete = new Date(`${date}T23:59:59Z`);
  const [parTiers, banques, tiers, demandes] = await Promise.all([
    prisma.ligneEcriture.groupBy({ by: ["tiersId"], where: { clientId, validee: true, tiersId: { not: null }, date: { lte: arrete } }, _sum: { debit: true, credit: true } }),
    prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, validee: true, compte: { startsWith: "52" }, date: { lte: arrete } }, _sum: { debit: true, credit: true } }),
    prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, code: true, nom: true, type: true, compteCollectif: true, email: true } }),
    prisma.demandeConfirmation.findMany({ where: { clientId, dateArrete: { gte: new Date(`${date}T00:00:00Z`), lte: arrete } }, omit: { token: true }, orderBy: { createdAt: "desc" } }),
  ]);
  const candidats = [
    ...parTiers.map((g) => { const t = tiers.find((x) => x.id === g.tiersId); const solde = Math.round((g._sum.debit ?? 0) - (g._sum.credit ?? 0)); return t ? { cle: t.id, type: t.type === "CLIENT" ? "CLIENT" : t.type === "FOURNISSEUR" ? "FOURNISSEUR" : "AUTRE", nom: t.nom, compte: t.compteCollectif, email: t.email, solde } : null; }).filter((x): x is NonNullable<typeof x> => !!x),
    ...banques.map((b) => ({ cle: b.compte, type: "BANQUE", nom: `Banque — compte ${b.compte}`, compte: b.compte, email: null as string | null, solde: Math.round((b._sum.debit ?? 0) - (b._sum.credit ?? 0)) })),
  ].filter((c) => Math.abs(c.solde) >= seuil && c.solde !== 0).sort((a, b) => Math.abs(b.solde) - Math.abs(a.solde));
  const total = (t: string) => candidats.filter((c) => c.type === t).reduce((s, c) => s + Math.abs(c.solde), 0);
  return NextResponse.json({ emailConfigure: isEmailSendConfigured(), candidats, couverture: { CLIENT: total("CLIENT"), FOURNISSEUR: total("FOURNISSEUR"), BANQUE: total("BANQUE") }, demandes: demandes.map((d) => ({ ...d, ecart: d.soldeConfirme != null && d.soldeAttendu != null ? Math.round(d.soldeConfirme - d.soldeAttendu) : null })) });
}

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), envoyer: z.boolean().default(false), message: z.string().trim().max(2000).optional(), demandes: z.array(z.object({ type: z.enum(["CLIENT", "FOURNISSEUR", "BANQUE", "AUTRE"]), nom: z.string().trim().min(2).max(150), email: z.string().trim().email().max(200), compte: z.string().regex(/^\d{2,10}$/).optional(), solde: z.number() })).min(1).max(100) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.envoyer && !isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré : enregistrez les demandes sans les envoyer." }, { status: 503 });
  let creees = 0, envoyees = 0; const erreurs: string[] = [];
  for (const t of b.demandes) {
    const d = await prisma.demandeConfirmation.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, type: t.type, tiersNom: t.nom, tiersEmail: t.email.toLowerCase(), compte: t.compte ?? null, soldeAttendu: Math.abs(t.solde), dateArrete: new Date(`${b.date}T12:00:00Z`), message: b.message ?? null, token: nouveauJeton(), creeParId: session.id } });
    creees++;
    if (b.envoyer) {
      try { await envoyerDemandeConfirmation(d); await prisma.demandeConfirmation.update({ where: { id: d.id }, data: { statut: "ENVOYEE", envoyeeAt: new Date() } }); envoyees++; } catch { erreurs.push(t.nom); }
    }
  }
  return NextResponse.json({ creees, envoyees, erreurs }, { status: 201 });
}

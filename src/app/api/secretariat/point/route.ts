import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { composerPoint, joursEntre, type ElementPoint } from "@/lib/secretariat/point-du-matin";
import { debutJourUtc, questionsEnAttente } from "@/lib/secretariat/serveur";
import { nomsClients } from "@/lib/cac/serveur";
import { fcfaTexte } from "@/lib/secretariat/format";

// GET : le point du matin — tout ce qui attend le secrétariat aujourd'hui, du plus urgent au moins urgent.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const cabinetId = session.cabinetId;
  const maintenant = new Date();
  const aujourdHui = debutJourUtc(maintenant);
  const demain = new Date(aujourdHui.getTime() + 86_400_000);
  const dans7 = new Date(aujourdHui.getTime() + 8 * 86_400_000);
  const [courriers, appels, rdv, depots, pieces, factures, forfaits, questions] = await Promise.all([
    prisma.courrier.findMany({ where: { cabinetId, statut: { in: ["A_TRAITER", "EN_COURS"] } }, select: { id: true, objet: true, expediteur: true, priorite: true, echeance: true, clientId: true, recuLe: true }, take: 200 }),
    prisma.appelMessage.findMany({ where: { cabinetId, statut: { in: ["A_RAPPELER", "TRANSMIS"] } }, select: { id: true, nom: true, objet: true, priorite: true, rappelerAvant: true, destinataireId: true, recuLe: true }, take: 200 }),
    prisma.meeting.findMany({ where: { cabinetId, status: "PLANIFIE", startTime: { gte: aujourdHui, lt: demain } }, select: { id: true, title: true, startTime: true, clientId: true, origine: true }, orderBy: { startTime: "asc" }, take: 50 }),
    prisma.taxDeclaration.findMany({ where: { cabinetId, status: { in: ["DRAFT", "PENDING", "REJECTED"] }, dueDate: { lt: dans7 } }, select: { id: true, type: true, period: true, dueDate: true, clientId: true }, take: 200 }),
    prisma.clientRequest.findMany({ where: { cabinetId, OR: [{ statut: "REPONSE_RECUE" }, { statut: "ENVOYEE", echeance: { lt: aujourdHui } }] }, select: { id: true, titre: true, type: true, statut: true, echeance: true, clientId: true }, take: 200 }),
    prisma.invoice.findMany({ where: { cabinetId, status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: aujourdHui } }, select: { id: true, invoiceNumber: true, total: true, dueDate: true, clientId: true }, take: 200 }),
    prisma.facturationRecurrente.findMany({ where: { cabinetId, actif: true, prochaineDate: { lte: maintenant } }, select: { id: true, libelle: true, prochaineDate: true, clientId: true }, take: 200 }),
    questionsEnAttente(cabinetId, 40),
  ]);
  const ids = [courriers, rdv, depots, pieces, factures, forfaits, questions].flatMap((l) => l.map((x: { clientId: string | null }) => x.clientId)).filter((x): x is string => Boolean(x));
  const noms = await nomsClients(cabinetId, ids);
  const n = (id: string | null) => (id ? noms.get(id) ?? "Client" : "");
  const el: ElementPoint[] = [];
  for (const c of courriers) {
    const j = c.echeance ? joursEntre(maintenant, c.echeance) : null;
    el.push({ rubrique: "COURRIER", titre: c.objet || "Courrier sans objet", detail: [c.expediteur, n(c.clientId), j !== null ? (j < 0 ? `échéance dépassée de ${-j} j` : `échéance dans ${j} j`) : ""].filter(Boolean).join(" · "), lien: "/secretariat/courrier", urgence: c.priorite === "URGENTE" || (j !== null && j <= 3) ? 2 : c.priorite === "HAUTE" ? 1 : 0, date: (c.echeance ?? c.recuLe).toISOString() });
  }
  for (const a of appels) {
    const enRetard = a.rappelerAvant && a.rappelerAvant < maintenant;
    el.push({ rubrique: "APPELS", titre: `Rappeler ${a.nom}`, detail: [a.objet, a.destinataireId === session.id ? "pour vous" : "", enRetard ? "délai de rappel dépassé" : ""].filter(Boolean).join(" · "), lien: "/secretariat/appels", urgence: a.priorite === "URGENTE" || enRetard ? 2 : a.priorite === "HAUTE" || a.destinataireId === session.id ? 1 : 0, date: (a.rappelerAvant ?? a.recuLe).toISOString() });
  }
  for (const r of rdv) el.push({ rubrique: "RENDEZ_VOUS", titre: `${r.startTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} — ${r.title}`, detail: [n(r.clientId), r.origine === "PORTAIL" ? "pris en ligne par le client" : ""].filter(Boolean).join(" · "), lien: "/secretariat/rendez-vous", urgence: 1, date: r.startTime.toISOString() });
  for (const d of depots) {
    const j = joursEntre(maintenant, d.dueDate);
    el.push({ rubrique: "DEPOTS", titre: `${d.type} ${d.period} — ${n(d.clientId)}`, detail: j < 0 ? `en retard de ${-j} j` : j === 0 ? "à déposer aujourd'hui" : `échéance dans ${j} j`, lien: "/secretariat/depots", urgence: j <= 1 ? 2 : 1, date: d.dueDate.toISOString() });
  }
  for (const p of pieces) el.push({ rubrique: "PIECES", titre: `${p.titre || p.type} — ${n(p.clientId)}`, detail: p.statut === "REPONSE_RECUE" ? "réponse du client à vérifier" : "échéance dépassée : relancer", lien: "/demandes", urgence: p.statut === "REPONSE_RECUE" ? 1 : 0, date: (p.echeance ?? maintenant).toISOString() });
  for (const f of factures) {
    const j = -joursEntre(maintenant, f.dueDate);
    el.push({ rubrique: "HONORAIRES", titre: `Facture ${f.invoiceNumber} — ${n(f.clientId)}`, detail: `${fcfaTexte(f.total)} impayés depuis ${j} j`, lien: "/billing/recouvrement", urgence: j > 60 ? 2 : j > 15 ? 1 : 0, date: f.dueDate.toISOString() });
  }
  for (const f of forfaits) el.push({ rubrique: "HONORAIRES", titre: `Forfait à facturer — ${n(f.clientId)}`, detail: `${f.libelle} : brouillon de facture à générer`, lien: "/secretariat/forfaits", urgence: 1, date: f.prochaineDate.toISOString() });
  for (const q of questions) {
    const j = -joursEntre(maintenant, q.recuLe);
    el.push({ rubrique: "QUESTIONS", titre: `${q.auteur} (${n(q.clientId) || q.canal})`, detail: `${q.contenu.slice(0, 140)}${q.contenu.length > 140 ? "…" : ""} · sans réponse depuis ${j} j`, lien: "/secretariat/questions", urgence: j >= 2 ? 2 : 1, date: q.recuLe.toISOString() });
  }
  return NextResponse.json({ date: aujourdHui.toISOString(), ...composerPoint(el) });
}

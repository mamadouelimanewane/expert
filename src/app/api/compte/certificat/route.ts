import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// GET ?code=CERT-XXXXXXXX : vérification publique d'une attestation de formation délivrée par l'académie.
// Ne renvoie que ce que l'attestation imprimée porte déjà : prénom et initiale, formation, date, cabinet, validité.
export async function GET(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnu";
  const lim = await rateLimit(`verif-certificat:${ip}`, 20, 600, { repliMemoire: true });
  if (!lim.success) return NextResponse.json({ error: "Trop de vérifications : réessayez dans quelques minutes." }, { status: 429 });
  const code = (new URL(req.url).searchParams.get("code") ?? "").trim().toUpperCase();
  if (!/^CERT-[0-9A-F]{8}$/.test(code)) return NextResponse.json({ error: "Code au format CERT-XXXXXXXX attendu." }, { status: 400 });
  const c = await prismaSystem.certificate.findUnique({
    where: { verificationCode: code },
    select: { issueDate: true, expiryDate: true, grade: true, cpfHours: true, cabinetId: true, user: { select: { firstName: true, lastName: true } }, course: { select: { title: true } } },
  });
  if (!c) return NextResponse.json({ valide: false, message: "Aucune attestation ne correspond à ce code." }, { status: 404 });
  const cabinet = c.cabinetId ? await prismaSystem.cabinet.findUnique({ where: { id: c.cabinetId }, select: { nom: true, raisonSociale: true } }) : null;
  const expiree = Boolean(c.expiryDate && c.expiryDate < new Date());
  return NextResponse.json({
    valide: !expiree, expiree, code,
    titulaire: `${c.user.firstName ?? ""} ${(c.user.lastName ?? "").slice(0, 1)}.`.trim(),
    formation: c.course.title, delivreeLe: c.issueDate, expireLe: c.expiryDate, mention: c.grade, heures: c.cpfHours,
    cabinet: cabinet?.raisonSociale || cabinet?.nom || null,
  });
}

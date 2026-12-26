import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { chargerParametres } from "@/lib/compta/serveur";
import { seuilsSuggeres } from "@/lib/compta/cloture-avancee";

// GET : seuil de signification du dossier et bases de calcul proposées ; PUT : l'expert fixe le seuil.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [lignes, params] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true }, take: 400000 }),
    chargerParametres(clientId),
  ]);
  const somme = (re: RegExp, f: (l: { debit: number; credit: number }) => number) => lignes.filter((l) => re.test(l.compte)).reduce((s, l) => s + f(l), 0);
  const ca = somme(/^70/, (l) => l.credit - l.debit);
  const rai = somme(/^[67]/, (l) => l.credit - l.debit) + somme(/^8[1-8]/, (l) => l.credit - l.debit);
  const parCompte = new Map<string, number>();
  for (const l of lignes) if (/^[1-5]/.test(l.compte)) parCompte.set(l.compte, (parCompte.get(l.compte) ?? 0) + l.debit - l.credit);
  const totalBilan = [...parCompte.values()].filter((s) => s > 0).reduce((s, x) => s + x, 0);
  return NextResponse.json({ seuilSignification: params.seuils.seuilSignification, seuilInsignifiant: params.seuils.seuilInsignifiant, ...seuilsSuggeres({ chiffreAffaires: ca, resultatAvantImpot: rai, totalBilan }) });
}

const schema = z.object({ clientId: zId, seuilSignification: z.number().min(0).max(1e13), seuilInsignifiant: z.number().min(0).max(1e13) });
export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Seuils invalides." }, { status: 400 });
  const b = p.data;
  if (b.seuilInsignifiant > b.seuilSignification) return NextResponse.json({ error: "Le seuil des anomalies insignifiantes doit rester inférieur au seuil de signification." }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existant = await prisma.parametresCompta.findFirst({ where: { clientId: b.clientId } });
  const seuils = { ...((existant?.seuils as object) ?? {}), seuilSignification: b.seuilSignification, seuilInsignifiant: b.seuilInsignifiant };
  if (existant) await prisma.parametresCompta.update({ where: { id: existant.id }, data: { seuils } });
  else await prisma.parametresCompta.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, seuils } });
  return NextResponse.json({ ok: true });
}

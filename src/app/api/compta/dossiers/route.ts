import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// Tableau de production : avancement de la tenue de chaque dossier dans le journal comptable.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const exercice = Number(new URL(req.url).searchParams.get("exercice")) || new Date().getFullYear();
  // Chaque agrégat est isolé : un agrégat en échec ne fait plus tomber tout le tableau (erreur 500) ;
  // il est signalé dans « avertissements » et le reste s'affiche.
  const avertissements: string[] = [];
  const sur = <T,>(nom: string, p: Promise<T>, defaut: T): Promise<T> =>
    p.catch((e: unknown) => {
      console.error(`[compta/dossiers] ${nom}`, e);
      avertissements.push(`${nom} : ${String((e as Error)?.message ?? e).split("\n").filter(Boolean).pop()?.slice(0, 200)}`);
      return defaut;
    });
  const [clients, parStatut, charges, produits, tresorerie, dernieres, verrous] = await Promise.all([
    sur("clients", prisma.client.findMany({ where: { isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true }, take: 2000 }), [] as any[]),
    sur("statuts", prisma.ecritureComptable.groupBy({ by: ["clientId", "statut"], where: { exercice }, _count: { _all: true } }), [] as any[]),
    sur("charges", prisma.ligneEcriture.groupBy({ by: ["clientId"], where: { exercice, validee: true, compte: { gte: "6", lt: "7" } }, _sum: { debit: true, credit: true } }), [] as any[]),
    sur("produits", prisma.ligneEcriture.groupBy({ by: ["clientId"], where: { exercice, validee: true, compte: { gte: "7", lt: "8" } }, _sum: { debit: true, credit: true } }), [] as any[]),
    sur("tresorerie", prisma.ligneEcriture.groupBy({ by: ["clientId"], where: { exercice, validee: true, OR: [{ compte: { startsWith: "52" } }, { compte: { startsWith: "57" } }, { compte: { startsWith: "55" } }] }, _sum: { debit: true, credit: true } }), [] as any[]),
    sur("dernieres", prisma.ecritureComptable.groupBy({ by: ["clientId"], where: { exercice }, _max: { date: true, updatedAt: true } }), [] as any[]),
    sur("verrous", prisma.periodeVerrouillee.findMany({ where: { periode: { startsWith: String(exercice) } }, select: { clientId: true, periode: true, cloture: true } }), [] as any[]),
  ]);
  const courant = new Date().toISOString().slice(0, 7);
  const moisEcoules = Array.from({ length: 12 }, (_, i) => `${exercice}-${String(i + 1).padStart(2, "0")}`).filter((m) => m < courant).length;
  const lignes = clients.map((c) => {
    const v = parStatut.filter((x) => x.clientId === c.id);
    const validees = v.find((x) => x.statut === "VALIDEE")?._count._all ?? 0, brouillons = v.find((x) => x.statut === "BROUILLON")?._count._all ?? 0;
    const ch = charges.find((x) => x.clientId === c.id)?._sum, pr = produits.find((x) => x.clientId === c.id)?._sum, tr = tresorerie.find((x) => x.clientId === c.id)?._sum;
    const vs = verrous.filter((x) => x.clientId === c.id);
    return {
      clientId: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Client",
      validees, brouillons, derniereEcriture: dernieres.find((x) => x.clientId === c.id)?._max.date ?? null, derniereActivite: dernieres.find((x) => x.clientId === c.id)?._max.updatedAt ?? null,
      resultat: Math.round(((pr?.credit ?? 0) - (pr?.debit ?? 0) - ((ch?.debit ?? 0) - (ch?.credit ?? 0))) * 100) / 100,
      tresorerie: Math.round(((tr?.debit ?? 0) - (tr?.credit ?? 0)) * 100) / 100,
      moisVerrouilles: vs.length, cloture: vs.some((x) => x.cloture),
    };
  }).filter((l) => l.validees || l.brouillons).sort((a, b) => b.brouillons - a.brouillons || a.nom.localeCompare(b.nom));
  return NextResponse.json({ exercice, moisEcoules, dossiers: lignes, sansJournal: clients.length - lignes.length, avertissements });
}

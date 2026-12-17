import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { normaliserCode, rapprocherImmobilisations, rapprocherStocks, type ArticleTheorique, type Comptage } from "@/lib/inventaire/rapprochement";

type Params = { params: Promise<{ id: string }> };

// Une campagne : référentiel à compter, comptages et rapprochement.
// PATCH { statut } ; PATCH { action: "appliquer" } met à jour le fichier des
// immobilisations du client (trouvé / manquant, localisation, date de contrôle).

async function charger(id: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return prisma.campagneInventaire.findUnique({ where: { id } });
}

type Fa = { id: string; code: string; label: string; category: string; value: number; purchaseDate: Date; serviceDate: Date | null; usefulLifeYears: number | null; residualValue: number; location: string | null; status: string };
type Cpt = { id: string; clientRef: string; code: string; libelle: string | null; quantite: number; site: string | null; emplacement: string | null; etat: string; equipe: string; commentaire: string | null; photoDocumentId: string | null; compteur: string; compteLe: Date };

async function donnees(c: NonNullable<Awaited<ReturnType<typeof charger>>>) {
  const comptages = (await prisma.comptageInventaire.findMany({ where: { campagneId: c.id }, orderBy: { compteLe: "desc" }, take: 50_000 })) as Cpt[];
  const pourRappro: Comptage[] = comptages.map((x) => ({ code: x.code, libelle: x.libelle, quantite: x.quantite, site: x.site, emplacement: x.emplacement, etat: x.etat, equipe: x.equipe, compteur: x.compteur }));
  if (c.type === "IMMOBILISATIONS") {
    const fichier = (await prisma.fixedAsset.findMany({ where: { clientId: c.clientId }, select: { id: true, code: true, label: true, category: true, value: true, purchaseDate: true, serviceDate: true, usefulLifeYears: true, residualValue: true, location: true, status: true }, take: 20_000 })) as Fa[];
    const referentiel = fichier.filter((f) => f.status !== "DISPOSED").map((f) => ({ code: f.code, libelle: f.label, site: f.location, categorie: f.category }));
    const rappro = rapprocherImmobilisations(fichier.map((f) => ({ code: f.code, libelle: f.label, categorie: f.category, valeur: f.value, dateAcquisition: f.purchaseDate, dateMiseEnService: f.serviceDate, dureeAns: f.usefulLifeYears, valeurResiduelle: f.residualValue, localisation: f.location, statut: f.status })), pourRappro, c.dateInventaire);
    return { comptages, referentiel, rappro, fichier };
  }
  const theorique = (Array.isArray(c.theorique) ? c.theorique : []) as ArticleTheorique[];
  return { comptages, referentiel: theorique.map((a) => ({ code: a.code, libelle: a.libelle, site: a.site ?? null, categorie: null })), rappro: rapprocherStocks(theorique, pourRappro, c.doubleComptage), fichier: [] as Fa[] };
}

export async function GET(_r: Request, { params }: Params) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const c = await charger(id);
  if (!c) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const client = await prisma.client.findUnique({ where: { id: c.clientId }, select: { companyName: true, firstName: true, lastName: true } });
  const { comptages, referentiel, rappro } = await donnees(c);
  return NextResponse.json({ campagne: { ...c, theorique: undefined, client: client?.companyName || `${client?.firstName ?? ""} ${client?.lastName ?? ""}`.trim() }, comptages, referentiel, rapprochement: rappro });
}

export async function PATCH(request: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  const c = await charger(id);
  if (!c) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (b.action === "appliquer") {
    if (c.type !== "IMMOBILISATIONS") return NextResponse.json({ error: "Seul un inventaire d'immobilisations met à jour un fichier." }, { status: 400 });
    if (c.appliqueeLe) return NextResponse.json({ error: "Résultats déjà appliqués au fichier des immobilisations." }, { status: 409 });
    const { rappro: brut, fichier } = await donnees(c);
    const rappro = brut as ReturnType<typeof rapprocherImmobilisations>;
    const parCode = new Map(fichier.map((f) => [normaliserCode(f.code), f]));
    const maj: Promise<unknown>[] = [];
    for (const t of rappro.trouves) {
      const f = parCode.get(normaliserCode(t.immo.code));
      if (!f) continue;
      const lieu = [t.comptage.site, t.comptage.emplacement].filter(Boolean).join(" / ") || f.location;
      maj.push(prisma.fixedAsset.update({ where: { id: f.id }, data: { status: "FOUND", lastAuditDate: c.dateInventaire, location: lieu } }));
    }
    for (const m of rappro.manquants) {
      const f = parCode.get(normaliserCode(m.immo.code));
      if (f) maj.push(prisma.fixedAsset.update({ where: { id: f.id }, data: { status: "MISSING", lastAuditDate: c.dateInventaire } }));
    }
    await Promise.all(maj);
    await prisma.campagneInventaire.update({ where: { id: c.id }, data: { appliqueeLe: new Date(), statut: "CLOTUREE" } });
    await AuditService.log({ action: "UPDATE", entity: "FIXED_ASSET", entityId: c.clientId, details: `Inventaire « ${c.titre} » appliqué par ${session.name} : ${rappro.trouves.length} trouvés, ${rappro.manquants.length} manquants.` }).catch(() => undefined);
    return NextResponse.json({ trouves: rappro.trouves.length, manquants: rappro.manquants.length });
  }

  const data: Record<string, unknown> = {};
  if (["PREPARATION", "COMPTAGE", "RAPPROCHEMENT", "CLOTUREE"].includes(String(b.statut))) data.statut = b.statut;
  if (typeof b.doubleComptage === "boolean") data.doubleComptage = b.doubleComptage;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  await prisma.campagneInventaire.update({ where: { id: c.id }, data });
  return NextResponse.json({ ok: true });
}

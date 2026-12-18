import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { lancerPointage } from "@/lib/agents/serveur-agents";

export const maxDuration = 60;

// POST { clientId, exercice, seuil?, taille? } → pointage de l'échantillon contre les pièces lues.
// POST { clientId, demander: [{ libelle, date, montant }] } → demandes au client pour les écritures non justifiées.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const b = await req.json().catch(() => null) as { clientId?: string; exercice?: string; seuil?: number; taille?: number; demander?: { libelle: string; date: string; montant: number }[] } | null;
  const clientId = b?.clientId ?? "";
  if (!session.cabinetId || !isObjectId(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  if (Array.isArray(b?.demander)) {
    const liste = b!.demander.slice(0, 100);
    if (!liste.length) return NextResponse.json({ error: "Rien à demander." }, { status: 400 });
    await prismaSystem.clientRequest.createMany({
      data: liste.map((e) => ({
        cabinetId: session.cabinetId, clientId, type: "Justificatif manquant", details: `Justificatif de l'écriture du ${String(e.date).slice(0, 10)} : ${String(e.libelle).slice(0, 120)} — ${Math.round(Number(e.montant)).toLocaleString("fr-FR")} FCFA`,
        priorite: "Moyenne", statut: "A_ENVOYER", titre: `Pièce : ${String(e.libelle).slice(0, 100)}`, categorie: "Pointage", lot: null, echeance: null, missionId: null,
        relances: 0, derniereRelanceAt: null, documentIds: [], reponseClient: null, motifRejet: null, traiteeAt: null, controle: { spec: { attendu: "document", formats: ["pdf", "image"], mots: [] } },
      })),
    });
    return NextResponse.json({ creees: liste.length });
  }
  const exercice = /^\d{4}$/.test(b?.exercice ?? "") ? b!.exercice! : String(new Date().getFullYear());
  const r = await lancerPointage({ cabinetId: session.cabinetId, clientId, exercice, seuil: Number(b?.seuil) || undefined, taille: Number(b?.taille) || undefined, userId: session.id });
  if (!r) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  return NextResponse.json(r);
}

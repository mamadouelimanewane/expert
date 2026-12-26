import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { calculerDossier } from "@/lib/conseil/dossier-credit-serveur";
import { promptDossierCredit } from "@/lib/conseil/dossier-credit-redaction";

type Params = { params: Promise<{ id: string }> };

// POST { document: "lettre" | "synthese" } : proposition de texte, renvoyée pour relecture (rien n'est enregistré ici).
export async function POST(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = z.object({ document: z.enum(["lettre", "synthese"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Document inconnu." }, { status: 400 });
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });
  const d = await prisma.dossierCredit.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const { systeme, utilisateur } = promptDossierCredit(p.data.document, { ...d, garanties: (d.garanties ?? []) as { nature: string; description: string; valeur: number }[] }, await calculerDossier(d));
  try {
    return NextResponse.json({ texte: (await completer(systeme, utilisateur, { maxTokens: 1800, fonction: "dossier-credit" })).trim() });
  } catch (e) {
    console.error("[dossier-credit rédaction]", e instanceof Error ? e.message.slice(0, 200) : e);
    return NextResponse.json({ error: "La proposition de texte a échoué. Réessayez plus tard." }, { status: 502 });
  }
}

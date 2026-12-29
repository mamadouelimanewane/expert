import Anthropic from "@anthropic-ai/sdk";
import prisma from "@/lib/prisma";
import { completer, extraireJson, isLLMConfigured } from "@/lib/llm";
import { MODELE_VISION, visionConfiguree } from "@/lib/ocr-vision";
import { nomClient } from "@/lib/financement/serveur";
import { CONSIGNE_COURRIER, normaliserAnalyse, rapprocherClient, type AnalyseCourrier } from "@/lib/secretariat/courrier";

// Fonctions serveur communes au secrétariat.

export const FORMATS_COURRIER = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const TAILLE_MAX_COURRIER = 15 * 1024 * 1024;

/** Lecture d'un courrier par l'IA : texte saisi, ou fichier (PDF ou image) lu par le modèle de vision. */
export async function analyserCourrier(o: { texte?: string; fichier?: { contenu: Buffer; mimeType: string } }): Promise<{ analyse: AnalyseCourrier | null; message?: string }> {
  try {
    if (o.fichier && visionConfiguree()) {
      const estPdf = o.fichier.mimeType === "application/pdf";
      const piece: Anthropic.ContentBlockParam = estPdf
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: o.fichier.contenu.toString("base64") } }
        : { type: "image", source: { type: "base64", media_type: o.fichier.mimeType as "image/jpeg" | "image/png" | "image/webp", data: o.fichier.contenu.toString("base64") } };
      const r = await new Anthropic().messages.create({ model: MODELE_VISION, max_tokens: 1200, system: CONSIGNE_COURRIER, messages: [{ role: "user", content: [piece, { type: "text", text: "Analyse ce courrier selon les règles et réponds en JSON." }] }] });
      const texte = r.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
      return { analyse: normaliserAnalyse(JSON.parse(extraireJson(texte))) };
    }
    if (o.texte?.trim() && isLLMConfigured()) {
      const t = await completer(CONSIGNE_COURRIER, `Courrier :\n"""\n${o.texte.slice(0, 20000)}\n"""`, { json: true, maxTokens: 900, fonction: "secretariat-courrier", qualite: "standard" });
      return { analyse: normaliserAnalyse(JSON.parse(extraireJson(t))) };
    }
    return { analyse: null, message: "Lecture par IA non disponible : renseignez le courrier à la main." };
  } catch (e) {
    console.error("[courrier] lecture IA", e instanceof Error ? e.message.slice(0, 200) : e);
    return { analyse: null, message: "La lecture par IA a échoué : renseignez le courrier à la main." };
  }
}

/** Clients du cabinet pour le rapprochement (nom et identifiants fiscaux). */
export async function clientsPourRapprochement(cabinetId: string) {
  const c = await prisma.client.findMany({ where: { cabinetId, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, ninea: true, ifu: true }, take: 5000 });
  return c.map((x) => ({ id: x.id, nom: nomClient(x), identifiants: [x.ninea, x.ifu].filter((v): v is string => Boolean(v)) }));
}

export function rapprocher(analyse: AnalyseCourrier | null, texte: string, clients: Awaited<ReturnType<typeof clientsPourRapprochement>>) {
  return rapprocherClient([analyse?.client, analyse?.objet, texte].filter(Boolean).join("\n"), clients);
}

export const parDate = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null);

/** Membres actifs du cabinet (nom affichable, rôle). */
export async function membresCabinet(cabinetId: string) {
  const { prismaSystem } = await import("@/lib/prisma");
  const m = await prismaSystem.user.findMany({ where: { cabinetId, isActive: true, role: { not: "CLIENT" } }, select: { id: true, firstName: true, lastName: true, email: true, role: true }, take: 300 });
  return m.map((u) => ({ id: u.id, role: String(u.role), nom: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email }));
}

/** Conversations client dont le dernier message visible vient du client (question restée sans réponse). */
export async function questionsEnAttente(cabinetId: string, limite = 60) {
  const canaux = await prisma.canal.findMany({ where: { cabinetId, type: "CLIENT", archive: false, dernierMessageAt: { gte: new Date(Date.now() - 45 * 86_400_000) } }, orderBy: { dernierMessageAt: "desc" }, take: limite, select: { id: true, nom: true, clientId: true, dernierMessageAt: true } });
  const r: { canalId: string; canal: string; clientId: string | null; messageId: string; auteur: string; contenu: string; recuLe: Date }[] = [];
  for (const c of canaux) {
    const dernier = await prisma.messageCanal.findFirst({ where: { cabinetId, canalId: c.id, interne: false, supprimeAt: null, auteurType: { in: ["STAFF", "CLIENT"] }, parentId: null }, orderBy: { createdAt: "desc" }, select: { id: true, auteurType: true, auteurNom: true, contenu: true, createdAt: true } });
    if (dernier?.auteurType === "CLIENT") r.push({ canalId: c.id, canal: c.nom, clientId: c.clientId, messageId: dernier.id, auteur: dernier.auteurNom, contenu: dernier.contenu, recuLe: dernier.createdAt });
  }
  return r;
}

export const debutJourUtc = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

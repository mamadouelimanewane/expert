import { prismaSystem } from "@/lib/prisma";
import type { OutilMcp } from "@/lib/mcp/protocole";

// ─────────────────────────────────────────────────────────────────────────────
// Outils MCP côté client du cabinet : depuis son propre assistant IA (Claude,
// ChatGPT…), le client consulte ce que son cabinet attend de lui, ses
// échéances, ses honoraires et ses documents. Lecture seule, limitée à SON
// dossier : le lien personnel du portail fixe le client et le cabinet.
// ─────────────────────────────────────────────────────────────────────────────

const jour = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

export function outilsClient(cabinetId: string, clientId: string): OutilMcp[] {
  const vide = { type: "object" as const, properties: {}, additionalProperties: false };
  return [
    {
      nom: "ce_que_le_cabinet_attend", titre: "Ce que mon cabinet attend de moi",
      description: "Demandes de pièces et d'informations envoyées par le cabinet et encore ouvertes, avec leur échéance.",
      schema: vide,
      executer: async () => {
        const d = await prismaSystem.clientRequest.findMany({ where: { cabinetId, clientId, statut: { in: ["ENVOYEE", "A_REVOIR"] } }, select: { titre: true, details: true, echeance: true, statut: true, motifRejet: true }, orderBy: { echeance: "asc" }, take: 100 });
        return { nombre: d.length, demandes: d.map((x) => ({ titre: x.titre ?? x.details.slice(0, 80), details: x.details, echeance: jour(x.echeance), aRefaire: x.statut === "A_REVOIR", motif: x.motifRejet })), ouAgir: "Répondez depuis l'onglet « Demandes » de votre espace client." };
      },
    },
    {
      nom: "mes_echeances", titre: "Mes échéances fiscales et sociales",
      description: "Déclarations à venir ou en retard suivies par le cabinet (type, période, date limite, montant connu).",
      schema: vide,
      executer: async () => {
        const d = await prismaSystem.taxDeclaration.findMany({ where: { cabinetId, clientId, status: { in: ["DRAFT", "PENDING"] } }, select: { type: true, period: true, dueDate: true, amount: true, status: true }, orderBy: { dueDate: "asc" }, take: 50 });
        return d.map((x) => ({ type: x.type, periode: x.period, dateLimite: jour(x.dueDate), montant: x.amount ?? null, enRetard: x.dueDate < new Date() }));
      },
    },
    {
      nom: "mes_honoraires", titre: "Mes factures d'honoraires",
      description: "Factures d'honoraires émises par le cabinet : à payer (avec échéance) et réglées.",
      schema: vide,
      executer: async () => {
        const f = await prismaSystem.invoice.findMany({ where: { cabinetId, clientId, status: { in: ["SENT", "OVERDUE", "PAID"] } }, select: { invoiceNumber: true, total: true, status: true, dueDate: true, paidDate: true }, orderBy: { issueDate: "desc" }, take: 30 });
        const aPayer = f.filter((x) => x.status !== "PAID");
        return { totalAPayer: Math.round(aPayer.reduce((s, x) => s + x.total, 0)), devise: "XOF", factures: f.map((x) => ({ numero: x.invoiceNumber, montant: Math.round(x.total), statut: x.status === "PAID" ? "réglée" : x.status === "OVERDUE" ? "en retard" : "à payer", echeance: jour(x.dueDate), regleeLe: jour(x.paidDate) })), ouPayer: "Onglet « Honoraires » de votre espace client (Wave, Orange Money ou carte si le cabinet l'a activé)." };
      },
    },
    {
      nom: "mes_documents", titre: "Mes documents",
      description: "Les 30 derniers documents déposés dans mon dossier (nom et date).",
      schema: vide,
      executer: async () => (await prismaSystem.document.findMany({ where: { cabinetId, clientId }, select: { originalName: true, fileName: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 30 })).map((d) => ({ nom: d.originalName || d.fileName, depose: jour(d.createdAt) })),
    },
    {
      nom: "documents_a_signer", titre: "Documents à signer",
      description: "Documents que le cabinet m'a envoyés pour signature électronique et qui attendent ma signature.",
      schema: vide,
      executer: async () => (await prismaSystem.demandeSignature.findMany({ where: { cabinetId, clientId, statut: "ENVOYEE", expireAt: { gt: new Date() } }, select: { titre: true, expireAt: true }, take: 20 })).map((s) => ({ titre: s.titre, avantLe: jour(s.expireAt), commentSigner: "Ouvrez le lien reçu par e-mail : un code vous sera envoyé pour signer." })),
    },
  ];
}

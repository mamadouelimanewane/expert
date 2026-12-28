import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { TENANT_PRISMA_MODELS } from "@/lib/tenant-models";
import { nettoyer, nomFichierExport } from "@/lib/export-cabinet";
import { journaliser } from "@/lib/securite/connexion";

export const maxDuration = 300;

// Export complet des données d'un cabinet, réservé à son administrateur.
// Le fichier est produit au fil de l'eau (JSON), table par table, par lots de 500.
type Delegue = { findMany: (a: unknown) => Promise<Record<string, unknown>[]> };

export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  const refus = refusDemonstration(session);
  if (refus) return refus;
  const cabinetId = session.cabinetId!;
  const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId } });
  if (!cabinet) return new Response("Cabinet introuvable", { status: 404 });
  await journaliser("EXPORT_COMPLET", session.email ?? "", { cabinetId, userId: session.id });

  const enc = new TextEncoder();
  const flux = new ReadableStream({
    async start(ctrl) {
      const ecrire = (t: string) => ctrl.enqueue(enc.encode(t));
      try {
        ecrire(JSON.stringify({ format: "cabinet360-export", version: 1, exporteLe: new Date().toISOString(), cabinet: nettoyer(cabinet as unknown as Record<string, unknown>), note: "Toutes les tables du cabinet. Les secrets (mots de passe, jetons, clés) ne sont jamais exportés. Les fichiers des pièces sont listés par leurs métadonnées ; leur contenu se télécharge depuis l'écran Documents." }).slice(0, -1));
        ecrire(`,"tables":{`);
        let premiereTable = true;
        for (const m of TENANT_PRISMA_MODELS) {
          const d = (prismaSystem as unknown as Record<string, Delegue>)[m.delegate];
          if (!d?.findMany) continue;
          ecrire(`${premiereTable ? "" : ","}${JSON.stringify(m.name)}:[`);
          premiereTable = false;
          let dernier: string | undefined; let premier = true;
          for (;;) {
            const lot = await d.findMany({ where: { cabinetId, ...(dernier ? { id: { gt: dernier } } : {}) }, orderBy: { id: "asc" }, take: 500 });
            for (const r of lot) { ecrire(`${premier ? "" : ","}${JSON.stringify(nettoyer(r))}`); premier = false; }
            if (lot.length < 500) break;
            dernier = lot[lot.length - 1].id as string;
          }
          ecrire("]");
        }
        ecrire("}}");
      } catch (e) {
        console.error("Export complet :", e);
        ecrire(`],"erreur":"Export interrompu, relancez-le."}}`);
      }
      ctrl.close();
    },
  });
  return new Response(flux, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${nomFichierExport(cabinet.slug)}"`, "Cache-Control": "no-store" } });
}

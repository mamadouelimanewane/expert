import { routesCollection } from "@/lib/serveur/documents-client";
import { planInterneCreation, planInterneMaj } from "@/lib/audit/schemas";

const r = routesCollection({ modele: "planAuditInterne", creation: planInterneCreation, modification: planInterneMaj });
export const GET = r.GET;
export const POST = r.POST;

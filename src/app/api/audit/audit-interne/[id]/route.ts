import { routesElement } from "@/lib/serveur/documents-client";
import { planInterneCreation, planInterneMaj } from "@/lib/audit/schemas";

const r = routesElement({ modele: "planAuditInterne", creation: planInterneCreation, modification: planInterneMaj });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

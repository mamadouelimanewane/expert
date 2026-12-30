import { routesElement } from "@/lib/serveur/documents-client";
import { processusCreation, processusMaj } from "@/lib/audit/schemas";

const r = routesElement({ modele: "processusControle", creation: processusCreation, modification: processusMaj, avecCreateur: true, filtre: (u) => (u.get("exercice") ? { exercice: Number(u.get("exercice")) } : {}) });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

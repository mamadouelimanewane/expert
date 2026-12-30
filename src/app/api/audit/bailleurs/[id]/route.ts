import { routesElement } from "@/lib/serveur/documents-client";
import { bailleurCreation, bailleurMaj } from "@/lib/audit/schemas";

const r = routesElement({ modele: "projetBailleur", creation: bailleurCreation, modification: bailleurMaj });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

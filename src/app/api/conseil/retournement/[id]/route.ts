import { routesElement } from "@/lib/serveur/documents-client";
import { retournementCreation, retournementMaj } from "@/lib/conseil/schemas";

const r = routesElement({ modele: "planRetournement", creation: retournementCreation, modification: retournementMaj });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

import { routesElement } from "@/lib/serveur/documents-client";
import { logicielCreation, logicielMaj } from "@/lib/conseil/schemas";

const r = routesElement({ modele: "projetLogiciel", creation: logicielCreation, modification: logicielMaj });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

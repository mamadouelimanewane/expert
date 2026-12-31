import { routesElement } from "@/lib/serveur/documents-client";
import { revuePackCreation, revuePackMaj } from "@/lib/secteurs/packs";

const r = routesElement({ modele: "revuePackSectoriel", creation: revuePackCreation, modification: revuePackMaj, avecCreateur: true });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

import { routesElement } from "@/lib/serveur/documents-client";
import { missionAssuranceCreation, missionAssuranceMaj } from "@/lib/audit/schemas";

const r = routesElement({ modele: "missionAssurance", creation: missionAssuranceCreation, modification: missionAssuranceMaj, avecCreateur: true });
export const GET = r.GET;
export const PUT = r.PUT;
export const DELETE = r.DELETE;

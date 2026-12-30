import { routesCollection } from "@/lib/serveur/documents-client";
import { missionAssuranceCreation, missionAssuranceMaj } from "@/lib/audit/schemas";

const r = routesCollection({ modele: "missionAssurance", creation: missionAssuranceCreation, modification: missionAssuranceMaj, avecCreateur: true });
export const GET = r.GET;
export const POST = r.POST;

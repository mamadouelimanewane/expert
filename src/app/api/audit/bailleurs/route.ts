import { routesCollection } from "@/lib/serveur/documents-client";
import { bailleurCreation, bailleurMaj } from "@/lib/audit/schemas";

const r = routesCollection({ modele: "projetBailleur", creation: bailleurCreation, modification: bailleurMaj });
export const GET = r.GET;
export const POST = r.POST;

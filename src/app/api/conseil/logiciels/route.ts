import { routesCollection } from "@/lib/serveur/documents-client";
import { logicielCreation, logicielMaj } from "@/lib/conseil/schemas";

const r = routesCollection({ modele: "projetLogiciel", creation: logicielCreation, modification: logicielMaj });
export const GET = r.GET;
export const POST = r.POST;

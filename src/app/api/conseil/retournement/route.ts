import { routesCollection } from "@/lib/serveur/documents-client";
import { retournementCreation, retournementMaj } from "@/lib/conseil/schemas";

const r = routesCollection({ modele: "planRetournement", creation: retournementCreation, modification: retournementMaj });
export const GET = r.GET;
export const POST = r.POST;

import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";

/**
 * L'ancien endpoint calculait un prétendu scellement sur un dossier fourni par
 * le navigateur sans vérifier ni persister ses pièces. Il est fermé afin de
 * ne plus émettre de certificat trompeur. Les travaux réels sont accessibles
 * dans /audit/missions et /api/audit/report.
 */
export async function POST() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  return NextResponse.json({
    error: "Le scellement du dossier CAC simulé a été retiré. Utilisez les travaux persistés du module Missions d’audit.",
    replacement: "/audit/missions",
  }, { status: 410 });
}

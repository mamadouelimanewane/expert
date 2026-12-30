import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { lireRelevePdf } from "@/lib/banque/releve-pdf";
import { signatureFichierValide } from "@/lib/whatsapp-media";

export const maxDuration = 300;

// POST (multipart, champ « fichier ») : transcrit un relevé PDF ou photographié ; rien n'est enregistré ici,
// les lignes reviennent à l'écran d'import qui les affiche pour contrôle avant import.
export async function POST(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const f = form?.get("fichier");
  if (!(f instanceof File) || !f.size) return NextResponse.json({ error: "Joignez le relevé." }, { status: 400 });
  if (f.size > 15 * 1024 * 1024) return NextResponse.json({ error: "Relevé trop volumineux (15 Mo au plus)." }, { status: 413 });
  const type = f.type === "image/jpg" ? "image/jpeg" : f.type;
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(type)) return NextResponse.json({ error: "Format accepté : PDF ou photo." }, { status: 415 });
  const contenu = Buffer.from(await f.arrayBuffer());
  if (!signatureFichierValide(type, contenu)) return NextResponse.json({ error: "Le fichier ne correspond pas à son format." }, { status: 400 });
  try {
    const r = await lireRelevePdf(contenu, type, f.name.slice(0, 200));
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.message }, { status: 503 });
  } catch (e) {
    console.error("[releve-pdf]", e instanceof Error ? e.message.slice(0, 200) : e);
    return NextResponse.json({ error: "La lecture du relevé a échoué ; utilisez un export CSV ou Excel de la banque." }, { status: 502 });
  }
}

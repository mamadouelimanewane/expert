import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { workspaces, workspaceHref } from "@/lib/workspaces";
import { publicCatalogue } from "@/lib/public-catalogue";
import { hasCatalogueTrial } from "@/lib/catalogue-trial";

// Keep old bookmarks working while opening the actual business module directly.
export default async function WorkspacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = workspaces.findIndex(workspace => workspace.slug === slug);
  if (index < 0) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user && !(await hasCatalogueTrial())) redirect("/abonnement");
  const destination = workspaceHref(publicCatalogue[index].workspace, slug);
  if (!session?.user) redirect("/login?retour=" + encodeURIComponent(destination));
  redirect(destination);
}

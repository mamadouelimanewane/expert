import { CentreUnivers } from "@/components/univers/CentreUnivers";

export const metadata = { title: "Univers et modules | Cabinet 360" };

export default function UniversPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Univers et modules</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Toutes les fonctions du cabinet, par métier</h1>
      </header>
      <CentreUnivers />
    </div>
  );
}

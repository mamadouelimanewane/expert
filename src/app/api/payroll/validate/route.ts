import { NextResponse } from "next/server";
import { calculerPaieParametree } from "@/lib/payroll/parametrable";
import { paramsValides } from "@/lib/payroll/parametrable-serveur";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { calculatePayroll, estPaysSupporte, PAYS_SUPPORTES, obtenirReglesPaie } from "@/lib/payroll/engines";
import { AuditService } from "@/lib/audit";
import { moisDePeriode } from "@/lib/payroll/periode";
import { calculerRetenues, imputerRetenues, retenuesOuvertes, type RetenueManuelle } from "@/lib/payroll/retenues-serveur";
import { contextePaieCompta, genererSalaires } from "@/lib/compta/paie-compta-serveur";

/**
 * Valide une période de paie et enregistre les bulletins.
 *
 * Le calcul est REFAIT côté serveur à partir des fiches salariés en base et
 * des seules variables du mois (absences, heures, primes) : la version
 * précédente enregistrait tels quels les montants envoyés par le navigateur,
 * qu'un client modifié pouvait fixer librement. Chaque bulletin fige aussi
 * les éléments d'entrée et le détail des rubriques, pour rester imprimable
 * à l'identique après une modification de la fiche du salarié.
 *
 * Ne déclenche AUCUN virement réel : l'intégration Mobile Money n'est pas
 * configurée. Le statut reste VALIDATED (pas PAID) tant qu'un vrai paiement
 * n'a pas été confirmé.
 */
interface VariableMois {
    employeeId?: unknown;
    absencesDays?: unknown;
    overtimeHours?: unknown;
    bonuses?: unknown;
    /** Détail des primes du mois : leur total remplace « bonuses ». */
    gains?: unknown;
    /** Retenues ponctuelles sur le net (libellé, montant). */
    retenuesManuelles?: unknown;
}
const lignesMontant = (v: unknown): { libelle: string; montant: number }[] =>
    Array.isArray(v) ? v.filter((x) => x && typeof x === "object").map((x) => ({ libelle: String((x as { libelle?: unknown }).libelle ?? "").trim().slice(0, 80), montant: Math.max(0, Math.round(nombre((x as { montant?: unknown }).montant))) })).filter((x) => x.libelle && x.montant > 0).slice(0, 20) : [];

const nombre = (v: unknown, defaut = 0) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || defaut);

export async function POST(req: Request) {
    const { session, denied } = await requireWriteAccess();
    if (denied) return denied;

    try {
        const { clientId, periodName, variables } = await req.json();

        if (!clientId || !periodName || !Array.isArray(variables) || variables.length === 0) {
            return NextResponse.json({ error: "Paramètres manquants" }, { status: 400 });
        }
        const ids = (variables as VariableMois[]).map((v) => v.employeeId);
        if (ids.some((id) => typeof id !== "string" || id.length !== 24)) {
            return NextResponse.json({ error: "Chaque variable de paie doit référencer un employeeId valide." }, { status: 400 });
        }

        const client = await prisma.client.findFirst({
            where: { id: clientId, cabinetId: session.cabinetId },
            include: { employees: { where: { id: { in: ids as string[] } } } },
        });
        if (!client) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
        if (client.employees.length !== new Set(ids).size) {
            return NextResponse.json({ error: "Un ou plusieurs salariés sont introuvables pour ce client." }, { status: 404 });
        }
        // Pays sans moteur intégré : paramètres saisis et validés par le cabinet, sinon refus explicite.
        const parametres = estPaysSupporte(client.country) ? null : await paramsValides(session.cabinetId, client.country);
        if (!estPaysSupporte(client.country) && !parametres) {
            return NextResponse.json(
                { error: `Aucun barème de paie pour « ${client.country} » (intégrés : ${PAYS_SUPPORTES.join(", ")}). Saisissez et faites valider les paramètres de ce pays dans Paie › Paramètres par pays.` },
                { status: 422 }
            );
        }

        // Une même période ne se valide qu'une fois par dossier.
        const existante = await prisma.payrollPeriod.findFirst({ where: { clientId, cabinetId: session.cabinetId, periodName } });
        if (existante) {
            return NextResponse.json(
                { error: `La période « ${periodName} » est déjà validée pour ce dossier (${existante.id}).`, periodId: existante.id },
                { status: 409 }
            );
        }

        const mois = moisDePeriode(periodName);
        const ouvertes = await retenuesOuvertes(session.cabinetId, clientId, client.employees.map((e) => e.id));
        const bulletins = client.employees.map((emp) => {
            const v = (variables as VariableMois[]).find((x) => x.employeeId === emp.id) ?? {};
            const absencesDays = Math.max(0, Math.min(30, Math.round(nombre(v.absencesDays))));
            const overtimeHours = Math.max(0, nombre(v.overtimeHours));
            const gains = lignesMontant(v.gains);
            const bonuses = gains.length ? gains.reduce((t, g) => t + g.montant, 0) : Math.max(0, nombre(v.bonuses));
            const manuelles: RetenueManuelle[] = lignesMontant(v.retenuesManuelles);
            const r = parametres ? calculerPaieParametree(parametres, { baseSalary: emp.baseSalary || 0, absencesDays, overtimeHours, bonuses, transportAllowance: emp.transportAllowance || 0, benefitsInKind: emp.avantagesNature || 0, maritalStatus: emp.maritalStatus || "CELIBATAIRE", childrenCount: emp.childrenCount || 0 }) : calculatePayroll(client.country, {
                baseSalary: emp.baseSalary || 0,
                absencesDays,
                overtimeHours,
                bonuses,
                transportAllowance: emp.transportAllowance || 0,
                maritalStatus: emp.maritalStatus || "CELIBATAIRE",
                childrenCount: emp.childrenCount || 0,
                isCadre: emp.isCadre || false,
                conjointsSansRevenu: emp.conjointsSansRevenu || 0,
                sexe: emp.sexe === "F" ? "F" : "M",
                benefitsInKind: emp.avantagesNature || 0,
                ...(client.paieAccidentRate != null ? { accidentRate: client.paieAccidentRate } : {}),
                ...(client.paieIpmSalarial != null ? { ipmRateSalarial: client.paieIpmSalarial } : {}),
                ...(client.paieIpmPatronal != null ? { ipmRatePatronal: client.paieIpmPatronal } : {}),
            });
            const ret = calculerRetenues(mois, r.netSalary, ouvertes(emp.id), manuelles);
            return { emp, absencesDays, overtimeHours, bonuses, gains, ret, r };
        });

        const reglesPaie = parametres ? { version: `Paramètres du cabinet ${parametres.version}`, moteur: "PARAMETRABLE", pays: parametres.pays, sources: parametres.sources } : obtenirReglesPaie(client.country);
        const period = await prisma.payrollPeriod.create({
            data: { cabinetId: session.cabinetId, periodName, mois, status: "VALIDATED", clientId, ruleVersion: reglesPaie?.version ?? null, ruleInfo: reglesPaie ?? undefined },
        });

        const payslips = await Promise.all(
            bulletins.map(({ emp, absencesDays, overtimeHours, bonuses, gains, ret, r }) =>
                prisma.payslip.create({
                    data: {
                        absencesDays,
                        overtimeHours,
                        bonuses,
                        baseSalary: emp.baseSalary || 0,
                        transportAllowance: emp.transportAllowance || 0,
                        avantagesNature: emp.avantagesNature || 0,
                        country: client.country,
                        detail: r.detail as object,
                        grossSalary: r.grossSalary,
                        netSalary: r.netSalary,
                        taxableIncome: r.taxableIncome,
                        taxes: r.taxes,
                        employeeSocials: r.socialSecurity,
                        employerSocials: r.employerContributions,
                        status: "VALIDATED",
                        gainsDetail: gains.length ? gains : undefined,
                        retenues: ret.lignes.length ? ret.lignes : undefined,
                        netAPayer: ret.netAPayer,
                        employeeId: emp.id,
                        periodId: period.id,
                    },
                })
            )
        );

        if (mois) for (const p of payslips) {
            const b = bulletins.find((x) => x.emp.id === p.employeeId);
            if (b?.ret.lignes.length) await imputerRetenues(p.id, mois, b.ret.lignes);
        }

        await AuditService.log({
            action: "CREATE",
            entity: "PAYROLL_PERIOD",
            entityId: period.id,
            newValue: { periodName, bulletins: payslips.length, netTotal: payslips.reduce((a, p) => a + p.netSalary, 0) },
            details: `Paie validée : ${periodName} (${payslips.length} bulletins)`,
        });

        // Liaison paie → comptabilité : écriture de salaires passée en brouillon si le dossier l'a demandé.
        let comptabilite: { ecritureId?: string; erreur?: string } | null = null;
        try {
            if ((await contextePaieCompta(clientId)).cp.auto) {
                const g = await genererSalaires(session, clientId, period.id);
                comptabilite = "erreur" in g && g.erreur ? { erreur: g.erreur } : { ecritureId: (g as { ecriture?: { id: string } }).ecriture?.id };
            }
        } catch { comptabilite = { erreur: "Écriture de salaires non générée : à passer depuis « Paie → comptabilité »." }; }

        return NextResponse.json({ success: true, period, payslips, paymentDisbursed: false, reglesPaie, comptabilite });
    } catch (error) {
        console.error("[Payroll Validate] Error:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}

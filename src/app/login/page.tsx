"use client";
import { SelecteurLangue, useLangue } from "@/components/i18n/useLangue";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, Loader2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/marque/Logo";
import { PHASE_TEST } from "@/lib/phase-test";

function LoginContent() {
    const { t } = useLangue();
    const router = useRouter();
    const searchParams = useSearchParams();
    const demoUnavailable = searchParams.get("demo") === "1";
    const subscribed    = searchParams.get("subscribed") === "1";
    const refPaiement   = searchParams.get("ref") || "";
    const initialEmail  = searchParams.get("email") || "";

    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState("");
    const [honeypot, setHoneypot] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    // Second facteur : le champ apparaît quand le compte a la double authentification.
    const [code, setCode] = useState("");
    const [demandeCode, setDemandeCode] = useState(false);

    // Visite de la démonstration partagée (phase de test seulement) : aucun compte réel n'est ouvert.
    const visiterDemonstration = async () => {
        setIsLoading(true);
        const r = await signIn("credentials", { redirect: false, email: "visite@demonstration.cabinet360.sn", password: "visite-de-la-demonstration" });
        setIsLoading(false);
        if (r?.error) setError("La démonstration n'est pas disponible pour le moment.");
        else router.push("/bi");
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (honeypot) {
            await new Promise((r) => setTimeout(r, 1200));
            setIsLoading(false);
            return;
        }

        setIsLoading(true);

        const res = await signIn("credentials", {
            redirect: false,
            email,
            password,
            code,
            _hp: honeypot,
        });

        if (res?.error) {
            if (res.error === "CODE_REQUIS") {
                setDemandeCode(true);
                setError("");
            } else {
                setError(
                    res.error === "CredentialsSignin"
                        ? "Email ou mot de passe incorrect."
                        : res.error === "CODE_INVALIDE"
                            ? "Code de vérification incorrect. Saisissez le code actuel de votre application, ou un code de secours."
                            : res.error === "MOT_DE_PASSE_EXPOSE"
                            ? "Le mot de passe de ce compte doit être changé pour des raisons de sécurité : cliquez sur « Mot de passe oublié » pour en définir un nouveau."
                            : res.error === "VERROUILLE"
                                ? "Trop de tentatives : connexion suspendue quelques minutes. Réessayez plus tard."
                                : res.error.startsWith("Connexion refusée")
                                    ? res.error
                                    : res.error.startsWith("ERREUR_TECHNIQUE")
                                    ? `Connexion impossible pour une raison technique (${res.error.slice(18).trim()}). Signalez-le à l'équipe.`
                                    : "Email ou mot de passe incorrect."
                );
            }
            setIsLoading(false);
        } else {
            const retour = searchParams.get("retour");
            if (retour && /^\/[a-z0-9][a-z0-9/-]*\?espace=[a-z]+$/.test(retour) && !retour.includes("//")) {
                router.push(retour);
            } else {
                router.push("/bi");
            }
        }
    };

    return (
        <div style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "100vh",
            background: "linear-gradient(135deg, #006B3F 0%, #009639 100%)",
            padding: "1rem",
        }}>
            <div style={{
                background: "white",
                borderRadius: "20px",
                padding: "2.5rem",
                boxShadow: "0 24px 64px rgba(0,0,0,0.3)",
                width: "100%",
                maxWidth: "420px",
            }}>
                {/* En-tête marque */}
                <div style={{ textAlign: "center", marginBottom: "2rem" }}>
                    <h1 style={{ margin: "0 0 0.5rem", display: "flex", justifyContent: "center" }}><Logo taille="lg" /></h1>
                    <p style={{ color: "#64748b", margin: 0, fontSize: "0.9rem" }}>{t("Le logiciel des cabinets d'expertise comptable de l'espace OHADA")}</p>
                </div>

                {demoUnavailable && (
                    <div role="status" style={{ background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412", borderRadius: "10px", padding: "0.75rem 1rem", marginBottom: "1.25rem", fontSize: "0.875rem" }}>
                        La démo est suspendue pendant la sécurisation des espaces cabinets. Aucun compte réel ne sera utilisé pour une démonstration.
                    </div>
                )}

                {/* Bannière succès abonnement Wave */}
                {subscribed && (
                    <div style={{
                        background: "linear-gradient(135deg, #ecfdf5, #d1fae5)",
                        border: "1px solid #34d399",
                        borderRadius: "12px",
                        padding: "1rem",
                        marginBottom: "1.25rem",
                        textAlign: "center",
                    }}>
                        <div style={{ fontSize: "1.5rem", marginBottom: "0.25rem" }}>🎉</div>
                        <p style={{ fontWeight: 700, color: "#065f46", margin: "0 0 0.25rem" }}>Retour de paiement reçu</p>
                        <p style={{ fontSize: "0.8rem", color: "#059669", margin: 0 }}>
                            Le fournisseur de paiement nous a redirigés ici. Le statut de votre abonnement doit être confirmé par le serveur avant son activation.
                            {refPaiement && <span style={{ display: "block", opacity: 0.7, marginTop: "0.25rem" }}>Réf : {refPaiement}</span>}
                        </p>
                    </div>
                )}


                {error && (
                    <div style={{
                        background: "#ffebee",
                        color: "#c62828",
                        padding: "0.9rem 1rem",
                        borderRadius: "10px",
                        marginBottom: "1.25rem",
                        fontSize: "0.875rem",
                        textAlign: "center",
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleLogin}>
                    {/* Honeypot invisible */}
                    <div aria-hidden="true" style={{ position: "absolute", opacity: 0, pointerEvents: "none", height: 0, overflow: "hidden" }}>
                        <label htmlFor="phone_number">Téléphone</label>
                        <input
                            id="phone_number"
                            name="phone_number"
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(e) => setHoneypot(e.target.value)}
                        />
                    </div>

                    {/* Email */}
                    <div style={{ marginBottom: "1.25rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "0.5rem", fontWeight: 500, fontSize: "0.875rem" }}>
                            <Mail size={16} style={{ color: "#006B3F" }} />
                            {t("Adresse e-mail")}
                        </label>
                        <input
                            type="email"
                            name="email"
                            autoComplete="username"
                            autoFocus
                            inputMode="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="vous@cabinet.sn"
                            required
                            style={{ width: "100%", padding: "0.85rem", border: "1px solid #cbd5e1", borderRadius: "10px", fontSize: "1rem", boxSizing: "border-box" }}
                        />
                    </div>

                    {/* Mot de passe */}
                    <div style={{ marginBottom: "1.75rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "0.5rem", fontWeight: 500, fontSize: "0.875rem" }}>
                            <Lock size={16} style={{ color: "#006B3F" }} />
                            {t("Mot de passe")}
                        </label>
                        <div style={{ position: "relative" }}>
                            <input
                                type={showPassword ? "text" : "password"}
                                name="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••••••"
                                required
                                style={{ width: "100%", padding: "0.85rem 3rem 0.85rem 0.85rem", border: "1px solid #cbd5e1", borderRadius: "10px", fontSize: "1rem", boxSizing: "border-box" }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                                aria-pressed={showPassword}
                                style={{ position: "absolute", right: "0.5rem", top: "50%", transform: "translateY(-50%)", background: "none", border: 0, padding: "0.5rem", color: "#64748b", cursor: "pointer", display: "flex" }}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    {demandeCode && (
                        <div style={{ marginBottom: "1.75rem" }}>
                            <label htmlFor="code-2fa" style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "0.5rem", fontWeight: 500, fontSize: "0.875rem" }}>
                                <ShieldCheck size={16} style={{ color: "#006B3F" }} />
                                Code de vérification
                            </label>
                            <input
                                id="code-2fa"
                                name="code"
                                autoFocus
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/[^0-9A-Fa-f-]/g, "").slice(0, 11))}
                                placeholder="123456"
                                required
                                style={{ width: "100%", padding: "0.85rem", border: "1px solid #cbd5e1", borderRadius: "10px", fontSize: "1.25rem", letterSpacing: "0.3em", textAlign: "center", boxSizing: "border-box" }}
                            />
                            <p style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.4rem" }}>Le code à 6 chiffres de votre application d’authentification. Téléphone perdu : saisissez un code de secours.</p>
                        </div>
                    )}

                    {/* Bouton connexion */}
                    <button
                        type="submit"
                        disabled={isLoading}
                        style={{
                            width: "100%",
                            padding: "0.9rem",
                            minHeight: "48px",
                            fontSize: "1rem",
                            background: "#006B3F",
                            color: "white",
                            border: "none",
                            borderRadius: "10px",
                            fontWeight: 600,
                            cursor: isLoading ? "not-allowed" : "pointer",
                            opacity: isLoading ? 0.6 : 1,
                            transition: "all 0.2s ease",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "0.5rem",
                        }}
                    >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                        {isLoading ? "Connexion…" : t("Se connecter")}
                    </button>
                </form>

                <div style={{ marginTop: "1rem", textAlign: "center" }}>
                    <Link href="/mot-de-passe-oublie" style={{ fontSize: "0.875rem", color: "#006B3F", fontWeight: 600 }}>
                        {t("Mot de passe oublié ?")}
                    </Link>
                </div>

                {/* Pas encore de compte : son propre cabinet d'essai, ou la visite de la démonstration partagée */}
                <div style={{ marginTop: "1.5rem", paddingTop: "1.25rem", borderTop: "1px solid #e2e8f0", textAlign: "center" }}>
                    <p style={{ margin: "0 0 0.75rem", fontSize: "0.875rem", color: "#475569" }}>{t("Pas encore de compte ?")}</p>
                    <Link href="/abonnement#demande" style={{ display: "block", padding: "0.7rem 1rem", borderRadius: "10px", border: "1px solid #006B3F", color: "#006B3F", fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}>
                        {t("Ouvrir mon cabinet d'essai gratuit, 30 jours")}
                    </Link>
                    {PHASE_TEST && (
                        <button type="button" disabled={isLoading} onClick={visiterDemonstration} style={{ marginTop: "0.6rem", background: "none", border: "none", color: "#006B3F", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer", textDecoration: "underline" }}>
                            {t("Visiter la démonstration sans compte")}
                        </button>
                    )}
                </div>

                {/* Lien vers landing */}
                <div style={{ marginTop: "1rem", textAlign: "center" }}>
                    <Link href="/" style={{ fontSize: "0.8rem", color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
                        {t("← Retour au site Cabinet 360")}
                    </Link>
                    <div style={{ display: "flex", justifyContent: "center", marginTop: "0.5rem" }}><SelecteurLangue /></div>
                </div>

                {/* Badge sécurité */}
                <div style={{ marginTop: "1.25rem", fontSize: "0.75rem", color: "#94a3b8", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}>
                    <ShieldCheck size={13} style={{ color: "#006B3F", flexShrink: 0 }} />
                    <span>Connexion chiffrée TLS • Accès réservé aux collaborateurs du cabinet</span>
                </div>
                <p style={{ marginTop: "0.75rem", fontSize: "0.72rem", color: "#94a3b8", textAlign: "center" }}>
                    <Link href="/conditions" style={{ color: "#64748b" }}>Conditions</Link> · <Link href="/confidentialite" style={{ color: "#64748b" }}>Confidentialité</Link> · <Link href="/mentions-legales" style={{ color: "#64748b" }}>Mentions légales</Link>
                </p>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "linear-gradient(135deg, #006B3F 0%, #009639 100%)" }}>
                <Loader2 style={{ width: "32px", height: "32px", color: "white", animation: "spin 1s linear infinite" }} />
            </div>
        }>
            <LoginContent />
        </Suspense>
    );
}

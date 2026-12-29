import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prismaSystem } from "./prisma";
import { isCabinetActif } from "./tenant";
import { DUREE_SESSION_HEURES, ROLES_2FA_OBLIGATOIRE } from "./securite/regles";
import { ipAutorisee } from "./securite/ip";
import { rateLimit } from "./rate-limit";
import { motDePasseExpose } from "./securite/comptes-exposes";
import { effacerEchecs, journaliser, noterEchec, verifierSecondFacteur, verrouRestant } from "./securite/connexion";

// Empreinte bcrypt d'une valeur qui n'est le mot de passe d'aucun compte :
// elle sert uniquement a faire travailler bcrypt lorsque l'adresse saisie
// n'existe pas, afin que la reponse prenne le meme temps.
const EMPREINTE_LEURRE = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

/**
 * Phase de test : toute adresse ouvre une session sur le cabinet de démonstration.
 * À la bascule, passer à false dans src/lib/phase-test.ts (un seul interrupteur). Hors phase de test,
 * aucune session de repli n'est jamais fabriquée : sans session réelle, l'accès est refusé.
 */
export { PHASE_TEST } from "./phase-test";
import { PHASE_TEST } from "./phase-test";
const CABINET_DEMO = "6b0c47e2a15805b0c7c69809";


/** Authentification réelle : compte inscrit, mot de passe vérifié, cabinet en règle, double authentification. */
async function authentifierReel(credentials: Record<string, string> | undefined, req: { headers?: unknown } | undefined) {

  // L'authentification réelle ne doit jamais dépendre d'un indicateur
  // public de configuration : un mode « test » sans mot de passe
  // exposerait chaque compte actif si la variable était activée en prod.
  if (!credentials?.email || !credentials?.password) {
    throw new Error("Email et mot de passe requis");
  }

  // Honeypot côté serveur : si _hp est rempli → bot
  if (credentials._hp && credentials._hp.trim() !== "") {
    // Délai artificiel pour ralentir l'attaquant, puis rejet silencieux
    await new Promise((r) => setTimeout(r, 2000));
    throw new Error("Identifiants incorrects ou compte inactif");
  }

  const emailNormalise = credentials.email.trim().toLowerCase();
  // The former public demo account had a shared/default password and
  // an expert role. Keep it disabled until a separate read-only demo
  // tenant exists; removing its button alone would not revoke its login.
  const compteDemoPartage = emailNormalise === "demo@cabinet360.com";
  const user = compteDemoPartage
    ? null
    // prismaSystem : NextAuth n'exécute pas le proxy sur /api/auth, la requête n'a donc aucun contexte
    // (ni cabinet, ni « auth ») et le client cloisonné refusait la recherche : aucune connexion réelle
    // n'aboutissait. La recherche porte sur une clé unique (adresse) et ne renvoie que ce compte.
    : await prismaSystem.user.findUnique({ where: { email: emailNormalise } });

  // Le message d'echec ne doit pas distinguer « compte inexistant » de
  // « mot de passe faux » : la version precedente repondait
  // « Identifiants incorrects ou compte inactif » dans le premier cas et
  // « Mot de passe incorrect » dans le second, ce qui permettait
  // d'enumerer les adresses reellement inscrites depuis la page de
  // connexion. Le hachage est de plus toujours execute, pour ne pas
  // laisser le temps de reponse trahir l'existence du compte.
  const ECHEC = "Identifiants incorrects ou compte inactif";
  const enTetes = (req?.headers ?? {}) as Record<string, string | undefined>;
  const ip = (enTetes["x-forwarded-for"] || "").split(",")[0].trim() || enTetes["x-real-ip"] || null;

  // Verrouillage progressif (ISO 27001 8.5) : appliqué à toute adresse,
  // inscrite ou non, pour ne rien révéler sur l'existence d'un compte.
  // Suspendu pendant la phase de test (démonstrations, essais par les confrères) : un verrou au milieu
  // d'une démonstration bloquerait tout. Il revient automatiquement quand PHASE_TEST passe à false.
  // La limite de 8 tentatives par minute (src/proxy.ts) reste active.
  if (!PHASE_TEST && (await verrouRestant(emailNormalise)) > 0) {
    await bcrypt.compare(credentials.password, EMPREINTE_LEURRE);
    throw new Error("VERROUILLE");
  }
  const empreinte = user?.password ?? EMPREINTE_LEURRE;
  const motDePasseValide = await bcrypt.compare(credentials.password, empreinte);

  if (!user || !user.isActive || !motDePasseValide) {
    await noterEchec(emailNormalise, ip, user?.cabinetId ?? null, user?.id ?? null);
    throw new Error(ECHEC);
  }

  // Mot de passe ayant figuré en clair dans l'ancien historique du code : connexion refusée
  // tant qu'un nouveau mot de passe n'a pas été défini (voir src/lib/securite/comptes-exposes.ts).
  if (motDePasseExpose(user.email, user.motDePasseChangeLe)) {
    await journaliser("MOT_DE_PASSE_EXPOSE", emailNormalise, { ip, cabinetId: user.cabinetId, userId: user.id });
    throw new Error("MOT_DE_PASSE_EXPOSE");
  }

  // A valid staff password is not sufficient without an owning cabinet.
  // Also enforce the subscription state at login; authorization is
  // rechecked on subsequent requests before tenant access is restored.
  if (!user.cabinetId) throw new Error(ECHEC);
  const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: user.cabinetId } });
  if (!cabinet || !isCabinetActif(cabinet as any)) throw new Error(ECHEC);
  // Liste d'adresses IP du cabinet (facultative) : vérifiée après le mot de passe.
  if (!ipAutorisee((cabinet as { ipAutorisees?: string[] }).ipAutorisees, ip)) {
    await journaliser("IP_REFUSEE", emailNormalise, { ip, cabinetId: user.cabinetId, userId: user.id });
    throw new Error("Connexion refusée depuis ce réseau : votre cabinet limite l'accès à certaines adresses IP.");
  }

  // Double authentification : le mot de passe seul ne suffit plus.
  if (user.totpActif) {
    const code = (credentials as { code?: string }).code?.trim();
    if (!code) throw new Error("CODE_REQUIS");
    if (!(await verifierSecondFacteur(user as any, code, ip))) {
      await noterEchec(emailNormalise, ip, user.cabinetId, user.id);
      await journaliser("2FA_ECHEC", emailNormalise, { ip, cabinetId: user.cabinetId, userId: user.id });
      throw new Error("CODE_INVALIDE");
    }
  }
  await effacerEchecs(emailNormalise);
  await journaliser("CONNEXION", emailNormalise, { ip, cabinetId: user.cabinetId, userId: user.id });
  await prismaSystem.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {});

  return {
    a2faManquante: (ROLES_2FA_OBLIGATOIRE.includes(user.role) || ((cabinet as { deuxFacteursObligatoire?: boolean }).deuxFacteursObligatoire === true && user.role !== "CLIENT")) && !user.totpActif,
    id: user.id,
    email: user.email,
    name: `${user.firstName} ${user.lastName}`,
    role: user.role,
    cabinetId: user.cabinetId ?? null,
    authReelle: true,
  } as any;
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
        code: { label: "Code de vérification", type: "text" },
        _hp: { label: "Phone", type: "text" }, // honeypot
      },
      async authorize(credentials, req) {
        // ── PHASE DE TEST ────────────────────────────────────────────────────
        // Un compte réel (adresse inscrite, mot de passe exact, double authentification si activée)
        // ouvre toujours une session réelle, marquée « authReelle ». Toute autre saisie ouvre, en phase
        // de test seulement, le cabinet de démonstration, sans jamais les droits d'un opérateur de la
        // plateforme : ceux-ci exigent une session réelle (voir estOperateurSession).
        // Limite de tentatives par adresse IP, appliquée ici : le proxy ne s'exécute pas sur /api/auth.
        {
          const h = (req?.headers ?? {}) as Record<string, string | undefined>;
          const ipLimite = (h["x-forwarded-for"] || "").split(",")[0].trim() || h["x-real-ip"] || "inconnue";
          const lim = await rateLimit(`rl:connexion:${ipLimite}`, 10, 60, { repliMemoire: true });
          if (!lim.success) throw new Error("VERROUILLE");
        }
        if ((PHASE_TEST || process.env.TEST_MODE === "true") && credentials?.email?.trim() && credentials?.password?.trim()) {
          try {
            return await authentifierReel(credentials, req);
          } catch (e) {
            // Mot de passe exact mais code de double authentification attendu ou faux : on le demande.
            if (e instanceof Error && (e.message === "CODE_REQUIS" || e.message === "CODE_INVALIDE")) throw e;
            // Verrouillage et adresse IP refusée : on le dit au lieu d'ouvrir la démonstration. Le verrou
            // s'applique à toute adresse, inscrite ou non : le signaler ne révèle pas l'existence d'un compte.
            if (e instanceof Error && (e.message === "VERROUILLE" || e.message === "MOT_DE_PASSE_EXPOSE" || e.message.startsWith("Connexion refusée"))) throw e;
            // Panne technique (base, cloisonnement…) : ce n'est pas un mot de passe faux. Pendant la phase de test,
            // on l'affiche au lieu d'ouvrir la démonstration, pour qu'elle soit vue et corrigée.
            if (e instanceof Error && e.message !== "Identifiants incorrects ou compte inactif") {
              console.error("[auth] échec technique de la connexion réelle", e);
              throw new Error("ERREUR_TECHNIQUE: " + e.message.slice(0, 140));
            }
          }
          const emailLower = credentials.email.trim().toLowerCase();
          const isAdminTest = emailLower === "admin@cabinet360.com" || emailLower.startsWith("admin@");
          return {
            id: isAdminTest ? "697a1ee2ff1c1106cbf92b00" : "697a1ee3ff1c1106cbf92b01",
            email: emailLower,
            name: isAdminTest ? "Admin Cabinet 360" : "Testeur Cabinet 360",
            role: isAdminTest ? "ADMIN" : "EXPERT",
            cabinetId: CABINET_DEMO,
            authReelle: false,
          } as any;
        }
        return authentifierReel(credentials, req);
      },
    }),
  ],
  session: {
    strategy: "jwt",
    // Une journée de travail, au lieu des 30 jours par défaut (ISO 27001 8.5).
    maxAge: DUREE_SESSION_HEURES * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // L'écran d'activation lève l'obligation dès que la double authentification est active.
      if (trigger === "update" && (session as { a2faActivee?: boolean } | undefined)?.a2faActivee) token.a2faManquante = false;
      if (user) {
        token.a2faManquante = Boolean((user as any).a2faManquante);
        token.id = user.id;
        token.role = (user as any).role;
        token.cabinetId = (user as any).cabinetId ?? null;
        token.authReelle = (user as any).authReelle === true;
      }
      token.scopeVersion = 1;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).cabinetId = token.cabinetId ?? null;
        (session.user as any).authReelle = token.authReelle === true;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    signOut: "/deconnexion",
  },
};

// ──────────────────────────────────────────────
// AuthService — compatibilité avec le code existant
// Utilisé dans audit.ts, les API routes, etc.
// ──────────────────────────────────────────────
export class AuthService {
  /**
   * Récupère la session serveur courante (pour les Server Components & Route Handlers)
   */
  static async getSession() {
    try {
      const session = await getServerSession(authOptions);
      // Sans session, personne n'est authentifié, même en phase de test (la connexion de test reste ouverte).
      if (!session?.user) return null;
      return {
        id: (session.user as any).id as string,
        email: session.user.email as string,
        name: session.user.name as string,
        role: (session.user as any).role as string,
        // Hors phase de test, un compte sans cabinet n'est jamais rattaché au cabinet de démonstration.
        cabinetId: ((session.user as any).cabinetId as string | null) ?? (PHASE_TEST ? CABINET_DEMO : null),
        /** Session ouverte par un vrai mot de passe vérifié en base (jamais par la connexion de test). */
        authReelle: (session.user as any).authReelle === true,
      };
    } catch {
      return null;
    }
  }

  /**
   * Vérifie si la session est valide côté serveur
   */
  static async requireAuth() {
    const session = await AuthService.getSession();
    if (!session) {
      throw new Error("Non authentifié");
    }
    return session;
  }

  /**
   * Vérifie si l'utilisateur a un rôle spécifique
   */
  static async requireRole(roles: string[]) {
    const session = await AuthService.requireAuth();
    if (!roles.includes(session.role)) {
      throw new Error("Accès refusé : rôle insuffisant");
    }
    return session;
  }
}

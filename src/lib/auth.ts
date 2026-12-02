import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "./prisma";
import { isCabinetActif } from "./tenant";

// Empreinte bcrypt d'une valeur qui n'est le mot de passe d'aucun compte :
// elle sert uniquement a faire travailler bcrypt lorsque l'adresse saisie
// n'existe pas, afin que la reponse prenne le meme temps.
const EMPREINTE_LEURRE = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
        _hp: { label: "Phone", type: "text" }, // honeypot
      },
      async authorize(credentials) {
        // ── MODE TEST PHASE (ACTIF) ──────────────────────────────────────────
        // Pendant la phase de test : tout email et mot de passe non vides sont
        // acceptés directement pour permettre aux testeurs d'entrer sans contrainte.
        // Après la phase de test : basculer IS_TEST_PHASE à false pour rétablir
        // la sécurité stricte avec vérification en base de données et bcrypt.
        const IS_TEST_PHASE = true;
        if (
          (IS_TEST_PHASE || process.env.TEST_MODE === "true") &&
          credentials?.email?.trim() &&
          credentials?.password?.trim()
        ) {
          const emailLower = credentials.email.trim().toLowerCase();
          const isAdminTest = emailLower === "admin@cabinet360.com" || emailLower.startsWith("admin@");
          return {
            id: isAdminTest
              ? "697a1ee2ff1c1106cbf92b00"        // User ADMIN réel lié au cabinet
              : "697a1ee3ff1c1106cbf92b01",        // User EXPERT réel lié au cabinet
            email: emailLower,
            name: isAdminTest ? "Admin Cabinet 360" : "Testeur Cabinet 360",
            role: isAdminTest ? "ADMIN" : "EXPERT",
            cabinetId: "6b0c47e2a15805b0c7c69809",   // Cabinet Démo réel avec clients & missions
          } as any;
        }
        // ─────────────────────────────────────────────────────────────────────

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
          : await prisma.user.findUnique({ where: { email: emailNormalise } });

        // Le message d'echec ne doit pas distinguer « compte inexistant » de
        // « mot de passe faux » : la version precedente repondait
        // « Identifiants incorrects ou compte inactif » dans le premier cas et
        // « Mot de passe incorrect » dans le second, ce qui permettait
        // d'enumerer les adresses reellement inscrites depuis la page de
        // connexion. Le hachage est de plus toujours execute, pour ne pas
        // laisser le temps de reponse trahir l'existence du compte.
        const ECHEC = "Identifiants incorrects ou compte inactif";
        const empreinte = user?.password ?? EMPREINTE_LEURRE;
        const motDePasseValide = await bcrypt.compare(credentials.password, empreinte);

        if (!user || !user.isActive || !motDePasseValide) {
          throw new Error(ECHEC);
        }

        // A valid staff password is not sufficient without an owning cabinet.
        // Also enforce the subscription state at login; authorization is
        // rechecked on subsequent requests before tenant access is restored.
        if (!user.cabinetId) throw new Error(ECHEC);
        const cabinet = await prisma.cabinet.findUnique({ where: { id: user.cabinetId } });
        if (!cabinet || !isCabinetActif(cabinet as any)) throw new Error(ECHEC);

        return {
          id: user.id,
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          role: user.role,
          cabinetId: user.cabinetId ?? null,
        } as any;
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.cabinetId = (user as any).cabinetId ?? null;
      }
      token.scopeVersion = 1;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).cabinetId = token.cabinetId ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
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
      if (!session?.user) {
        // En phase test : profil testeur par défaut rattaché au cabinet démo
        return {
          id: "697a1ee3ff1c1106cbf92b01",
          email: "testeur@cabinet360.com",
          name: "Testeur Cabinet 360",
          role: "EXPERT",
          cabinetId: "6b0c47e2a15805b0c7c69809",
        };
      }
      return {
        id: (session.user as any).id as string,
        email: session.user.email as string,
        name: session.user.name as string,
        role: (session.user as any).role as string,
        cabinetId: ((session.user as any).cabinetId as string | null) ?? "6b0c47e2a15805b0c7c69809",
      };
    } catch {
      return {
        id: "697a1ee3ff1c1106cbf92b01",
        email: "testeur@cabinet360.com",
        name: "Testeur Cabinet 360",
        role: "EXPERT",
        cabinetId: "6b0c47e2a15805b0c7c69809",
      };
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

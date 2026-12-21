import { MongoClient } from "mongodb";
import { randomBytes, createHash } from "crypto";
import { cookies } from "next/headers";
import { encode, decode } from "next-auth/jwt";
import { TRIAL_DAYS } from "@/lib/trial-duration";

export const TRIAL_REQUEST_COOKIE = "cabinet360_trial_request";
const seconds = TRIAL_DAYS * 86400;
let connection: Promise<MongoClient> | undefined;

function secret() {
  const value = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!value) throw new Error("Secret de session indisponible");
  return value;
}

async function requests() {
  if (!process.env.DATABASE_URL) throw new Error("Base de données indisponible");
  if (!connection) {
    connection = new MongoClient(process.env.DATABASE_URL, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 }).connect();
    connection.catch(() => { connection = undefined; });
  }
  return (await connection).db().collection<TrialRequest>("catalogue_trial_requests");
}

type TrialRequest = { _id: string; name: string; email: string; cabinet: string; message: string; offer?: string; createdAt: Date; expiresAt: Date; tokenHash: string };

export async function registerTrial(input: Omit<TrialRequest, "_id" | "createdAt" | "expiresAt" | "tokenHash">) {
  const key = secret();
  const id = createHash("sha256").update(input.email).digest("hex");
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + seconds * 1000);
  const tokenId = randomBytes(32).toString("hex");
  const token = await encode({ secret: key, token: { purpose: "registered-trial", id, tokenId }, maxAge: seconds });
  const collection = await requests();
  // The email hash is the unique MongoDB _id, preventing repeated trials.
  await collection.insertOne({ _id: id, ...input, createdAt, expiresAt, tokenHash: createHash("sha256").update(tokenId).digest("hex") });
  return token;
}

export async function getRegisteredTrial() {
  const value = (await cookies()).get(TRIAL_REQUEST_COOKIE)?.value;
  if (!value) return null;
  try {
    const token = await decode({ secret: secret(), token: value });
    if (token?.purpose !== "registered-trial" || typeof token.id !== "string" || !/^[a-f0-9]{64}$/.test(token.id) || typeof token.tokenId !== "string") return null;
    const record = await (await requests()).findOne({ _id: token.id });
    return record && record.expiresAt.getTime() > Date.now() && record.tokenHash === createHash("sha256").update(token.tokenId).digest("hex") ? record : null;
  } catch { return null; }
}

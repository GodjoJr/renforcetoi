import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { parrainDepuisCode } from "@/lib/parrainage";
import { attenteRestante, ipDe, messageAttente, noterEchec, noterSucces } from "@/lib/tentatives";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_USERS = Number(process.env.MAX_USERS ?? 15);

// Comparaison à temps constant pour éviter les attaques par timing sur le code d'invitation.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function POST(request: Request) {
  const inviteCodeEnv = process.env.SIGNUP_INVITE_CODE;
  if (!inviteCodeEnv) {
    return NextResponse.json(
      { error: "L'inscription n'est pas configurée sur ce serveur (SIGNUP_INVITE_CODE manquant)." },
      { status: 503 }
    );
  }

  let body: { prenom?: string; email?: string; password?: string; inviteCode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const prenom = (body.prenom ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const inviteCode = body.inviteCode ?? "";

  const admin = await getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase n'est pas configuré sur ce serveur." }, { status: 503 });
  }

  // Délai progressif entre deux codes d'invitation erronés depuis la même adresse IP.
  const cleTentative = `inscription:${ipDe(request)}`;
  const attente = await attenteRestante(admin, cleTentative);
  if (attente > 0) return NextResponse.json({ error: messageAttente(attente), attente }, { status: 429 });

  // Code d'invitation général, ou code de parrainage d'un membre (AMI-XXXXXX).
  let parrain: { id: string } | null = null;
  if (!safeEqual(inviteCode, inviteCodeEnv)) {
    const { data: tous } = await admin.auth.admin.listUsers({ perPage: 1000 });
    parrain = parrainDepuisCode(inviteCode, tous?.users ?? []);
  }
  if (!safeEqual(inviteCode, inviteCodeEnv) && !parrain) {
    await noterEchec(admin, cleTentative);
    // Message volontairement générique pour ne pas aider un attaquant à deviner le code.
    return NextResponse.json({ error: "Code d'invitation ou informations invalides." }, { status: 403 });
  }
  await noterSucces(admin, cleTentative);
  if (!prenom || prenom.length > 50) {
    return NextResponse.json({ error: "Prénom invalide." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Le mot de passe doit contenir au moins 8 caractères." }, { status: 400 });
  }

  // Limite le nombre total de comptes (application strictement privée).
  const { data: existing, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) {
    return NextResponse.json({ error: "Impossible de vérifier le nombre de comptes existants." }, { status: 500 });
  }
  if ((existing?.users?.length ?? 0) >= MAX_USERS) {
    return NextResponse.json(
      { error: `Le nombre maximum de comptes (${MAX_USERS}) est atteint pour cette application privée.` },
      { status: 403 }
    );
  }
  if (existing?.users?.some((u) => u.email?.toLowerCase() === email)) {
    return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
  }

  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // application privée à accès restreint : pas de vérification par email nécessaire
    user_metadata: parrain ? { prenom, parrain: parrain.id } : { prenom },
  });

  if (createError) {
    return NextResponse.json({ error: "Impossible de créer le compte." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

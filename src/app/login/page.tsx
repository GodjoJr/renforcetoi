"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";
import { UserPlus, LogIn, Eye, EyeOff } from "lucide-react";
import clsx from "clsx";

const CLE_ECHECS = "renforcetoi-echecs-connexion";

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/";
  const supabase = getSupabaseClient();

  // Lien d'invitation (/login?invitation=AMI-XXXXXX) : inscription avec le code déjà rempli.
  const invitation = (searchParams.get("invitation") ?? "").trim().toUpperCase().slice(0, 40);
  const [mode, setMode] = useState<"connexion" | "inscription" | "oubli">(invitation ? "inscription" : "connexion");
  const [info, setInfo] = useState("");
  const [voirMdp, setVoirMdp] = useState(false);
  const [voirCode, setVoirCode] = useState(!!invitation);
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState(invitation);
  const [erreur, setErreur] = useState(
    searchParams.get("bloque") ? "Ton compte a été bloqué. Contacte l'administrateur de l'application." : ""
  );
  const [chargement, setChargement] = useState(false);

  // Délai progressif après un mot de passe erroné (1 s, 2 s, 4 s… max 60 s), sans limite d'essais.
  // Côté serveur, Supabase applique en plus ses propres limites sur la connexion.
  const [finAttente, setFinAttente] = useState(0);
  const [, setTic] = useState(0);
  const attente = Math.max(0, Math.ceil((finAttente - Date.now()) / 1000));
  useEffect(() => {
    try {
      const { fin } = JSON.parse(localStorage.getItem(CLE_ECHECS) ?? "{}");
      if (fin) setFinAttente(fin);
    } catch {}
  }, []);
  useEffect(() => {
    if (attente <= 0) return;
    const id = setInterval(() => setTic((t) => t + 1), 500);
    return () => clearInterval(id);
  }, [attente]);
  function noterEchecConnexion() {
    let echecs = 0;
    try {
      echecs = JSON.parse(localStorage.getItem(CLE_ECHECS) ?? "{}").echecs ?? 0;
    } catch {}
    echecs += 1;
    const fin = Date.now() + Math.min(60, 2 ** (echecs - 1)) * 1000;
    localStorage.setItem(CLE_ECHECS, JSON.stringify({ echecs, fin }));
    setFinAttente(fin);
  }

  if (!supabase) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-6">
        <div className="max-w-sm rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          <p className="font-semibold">Supabase n&apos;est pas configuré.</p>
          <p className="mt-1">
            Renseigne <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
            <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (voir README.md) pour
            activer les comptes utilisateurs.
          </p>
        </div>
      </main>
    );
  }

  async function handleConnexion(e: React.FormEvent) {
    e.preventDefault();
    if (attente > 0) return;
    setErreur("");
    setChargement(true);
    const { data, error } = await supabase!.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setChargement(false);
    if (error && /banned/i.test(error.message)) {
      setErreur("Ton compte a été bloqué. Contacte l'administrateur de l'application.");
      return;
    }
    if (error || !data.user) {
      noterEchecConnexion();
      setErreur("Email ou mot de passe incorrect.");
      return;
    }
    localStorage.removeItem(CLE_ECHECS);
    naviguerEnRechargeant(next);
  }

  async function handleOubli(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    await supabase!.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reinitialiser`,
    });
    setChargement(false);
    // Message identique que le compte existe ou non, pour ne pas révéler les emails inscrits.
    setInfo("Si un compte existe avec cet email, tu vas recevoir un lien pour choisir un nouveau mot de passe. Pense à vérifier tes spams.");
  }

  async function handleInscription(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prenom, email, password, inviteCode }),
      });
      const resultat = await res.json();
      if (!res.ok) {
        setErreur(resultat.error ?? "Impossible de créer le compte.");
        setChargement(false);
        return;
      }
      const { data, error } = await supabase!.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      setChargement(false);
      if (error || !data.user) {
        setErreur("Compte créé, mais la connexion automatique a échoué. Connecte-toi manuellement.");
        setMode("connexion");
        return;
      }
      naviguerEnRechargeant(next);
    } catch {
      setChargement(false);
      setErreur("Une erreur est survenue.");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- petit SVG statique, déjà en cache hors ligne */}
          <img src="/icons/icon.svg" alt="" width={64} height={64} className="mx-auto mb-3 h-16 w-16 rounded-2xl shadow-sm" />
          <h1 className="text-xl font-bold">RenforceToi</h1>
          <p className="text-sm text-neutral-500">Application privée — accès réservé</p>
        </div>

        <div className="mb-4 flex rounded-full bg-neutral-100 p-1">
          <button
            onClick={() => setMode("connexion")}
            className={clsx(
              "flex-1 flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold",
              mode === "connexion" ? "bg-white shadow-sm" : "text-neutral-500"
            )}
          >
            <LogIn size={14} /> Connexion
          </button>
          <button
            onClick={() => setMode("inscription")}
            className={clsx(
              "flex-1 flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold",
              mode === "inscription" ? "bg-white shadow-sm" : "text-neutral-500"
            )}
          >
            <UserPlus size={14} /> Inscription
          </button>
        </div>

        {mode === "oubli" ? (
          <form onSubmit={handleOubli} className="space-y-3">
            <p className="text-sm text-neutral-600">Saisis ton email : tu recevras un lien pour choisir un nouveau mot de passe.</p>
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 text-sm"
              autoComplete="email"
            />
            {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{info}</p>}
            <button type="submit" disabled={chargement} className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white disabled:opacity-60">
              {chargement ? "Envoi..." : "Envoyer le lien"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("connexion");
                setInfo("");
              }}
              className="w-full text-center text-xs font-semibold text-neutral-500"
            >
              Retour à la connexion
            </button>
          </form>
        ) : (
        <form onSubmit={mode === "connexion" ? handleConnexion : handleInscription} className="space-y-3">
          {mode === "inscription" && (
            <input
              type="text"
              required
              placeholder="Prénom"
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 text-sm"
              autoComplete="given-name"
            />
          )}
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 p-3 text-sm"
            autoComplete="email"
          />
          <div className="relative">
            <input
              type={voirMdp ? "text" : "password"}
              required
              minLength={8}
              placeholder="Mot de passe (8 caractères min.)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 pr-11 text-sm"
              autoComplete={mode === "connexion" ? "current-password" : "new-password"}
            />
            <button
              type="button"
              onClick={() => setVoirMdp((v) => !v)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-400"
              aria-label={voirMdp ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-pressed={voirMdp}
            >
              {voirMdp ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {mode === "inscription" && (
            <div className="relative">
              <input
                type={voirCode ? "text" : "password"}
                required
                placeholder="Code d'invitation d'un ami (AMI-XXXXXX)"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 p-3 pr-11 text-sm"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setVoirCode((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-400"
                aria-label={voirCode ? "Masquer le code d'invitation" : "Afficher le code d'invitation"}
                aria-pressed={voirCode}
              >
                {voirCode ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}

          {erreur && <p className="text-sm text-red-600">{erreur}</p>}
          {searchParams.get("supprime") && !erreur && <p className="text-sm text-emerald-700">Ton compte et tes données ont bien été supprimés.</p>}

          <button
            type="submit"
            disabled={chargement || (mode === "connexion" && attente > 0)}
            className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {chargement
              ? "Veuillez patienter..."
              : mode === "connexion"
                ? attente > 0
                  ? `Réessaie dans ${attente} s`
                  : "Se connecter"
                : "Créer mon compte"}
          </button>
          {mode === "connexion" && (
            <button
              type="button"
              onClick={() => {
                setMode("oubli");
                setErreur("");
              }}
              className="w-full text-center text-xs font-semibold text-orange-600"
            >
              Mot de passe oublié ?
            </button>
          )}
        </form>
        )}

        {mode === "inscription" && (
          <p className="mt-3 text-center text-xs text-neutral-400">
            L&apos;inscription se fait uniquement sur invitation : demande à un ami inscrit son code (Club → Inviter un ami).
          </p>
        )}
        {mode === "inscription" && (
          <p className="mt-2 text-center text-[11px] leading-relaxed text-neutral-400">
            En créant un compte, tu acceptes que tes données soient traitées pour faire fonctionner l&apos;application, comme décrit dans les{" "}
            <a href="/mentions-legales" className="underline">
              mentions légales et la politique de confidentialité
            </a>
            . Moins de 15 ans : avec l&apos;accord d&apos;un parent.
          </p>
        )}
        <a href="/mentions-legales" className="mt-6 block text-center text-xs text-neutral-400 underline">
          Mentions légales et confidentialité
        </a>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

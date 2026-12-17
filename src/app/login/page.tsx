"use client";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import { Lock, UserPlus, LogIn } from "lucide-react";
import clsx from "clsx";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/";
  const supabase = getSupabaseClient();

  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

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
    setErreur("");
    setChargement(true);
    const { data, error } = await supabase!.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setChargement(false);
    if (error || !data.user) {
      setErreur("Email ou mot de passe incorrect.");
      return;
    }
    router.push(next);
    router.refresh();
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
        router.push(next);
      router.refresh();
    } catch {
      setChargement(false);
      setErreur("Une erreur est survenue.");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-violet-600 text-white">
            <Lock size={24} />
          </div>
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
          <input
            type="password"
            required
            minLength={8}
            placeholder="Mot de passe (8 caractères min.)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 p-3 text-sm"
            autoComplete={mode === "connexion" ? "current-password" : "new-password"}
          />
          {mode === "inscription" && (
            <input
              type="password"
              required
              placeholder="Code d'invitation"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 text-sm"
              autoComplete="off"
            />
          )}

          {erreur && <p className="text-sm text-red-600">{erreur}</p>}

          <button
            type="submit"
            disabled={chargement}
            className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {chargement ? "Veuillez patienter..." : mode === "connexion" ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>

        {mode === "inscription" && (
          <p className="mt-3 text-center text-xs text-neutral-400">
            Le code d&apos;invitation t&apos;est communiqué directement par l&apos;administrateur de l&apos;application.
          </p>
        )}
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

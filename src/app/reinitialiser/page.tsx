"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";
import ChampMotDePasse from "@/components/ChampMotDePasse";
import { KeyRound } from "lucide-react";

// Page ouverte depuis le lien de l'email « mot de passe oublié ».
// Deux formats de lien sont acceptés :
//  - ?token_hash=...&type=recovery (recommandé : fonctionne quel que soit le
//    navigateur qui ouvre le lien, voir README)
//  - ?code=... (modèle d'email par défaut de Supabase : le lien doit être ouvert
//    dans le navigateur où la demande a été faite)
function Reinitialisation() {
  const params = useSearchParams();
  const supabase = getSupabaseClient();
  const [etat, setEtat] = useState<"verification" | "pret" | "invalide" | "termine">("verification");
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);
  const fait = useRef(false);

  useEffect(() => {
    if (fait.current || !supabase) return;
    fait.current = true;
    (async () => {
      const tokenHash = params.get("token_hash");
      const code = params.get("code");
      let ok = false;
      if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })).error;
      else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
      else ok = !!(await supabase.auth.getSession()).data.session;
      setEtat(ok ? "pret" : "invalide");
    })();
  }, [params, supabase]);

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (mdp !== confirmation) {
      setErreur("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setChargement(true);
    const { error } = await supabase!.auth.updateUser({ password: mdp });
    setChargement(false);
    if (error) {
      setErreur(error.message.includes("different") ? "Choisis un mot de passe différent de l'ancien." : "Impossible de changer le mot de passe. Réessaie.");
      return;
    }
    setEtat("termine");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-violet-600 text-white">
            <KeyRound size={24} />
          </div>
          <h1 className="text-xl font-bold">Nouveau mot de passe</h1>
        </div>

        {etat === "verification" && <p className="text-center text-sm text-neutral-500">Vérification du lien...</p>}

        {etat === "invalide" && (
          <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
            Ce lien est invalide ou a expiré. Refais une demande depuis l&apos;écran de connexion, puis ouvre le lien reçu sur ce même appareil.
            <Link href="/login" className="mt-3 block font-semibold text-rose-700 underline">
              Retour à la connexion
            </Link>
          </div>
        )}

        {etat === "pret" && (
          <form onSubmit={valider} className="space-y-3">
            <ChampMotDePasse value={mdp} onChange={setMdp} placeholder="Nouveau mot de passe (8 caractères min.)" autoComplete="new-password" minLength={8} />
            <ChampMotDePasse value={confirmation} onChange={setConfirmation} placeholder="Confirme le mot de passe" autoComplete="new-password" minLength={8} />
            {erreur && <p className="text-sm text-red-600">{erreur}</p>}
            <button type="submit" disabled={chargement} className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white disabled:opacity-60">
              {chargement ? "Enregistrement..." : "Enregistrer"}
            </button>
          </form>
        )}

        {etat === "termine" && (
          <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
            Mot de passe modifié : ton nouveau mot de passe est actif.
            <button onClick={() => naviguerEnRechargeant("/")} className="mt-3 w-full rounded-xl bg-emerald-600 py-2.5 font-semibold text-white">
              Aller à l&apos;accueil
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default function ReinitialiserPage() {
  return (
    <Suspense fallback={null}>
      <Reinitialisation />
    </Suspense>
  );
}

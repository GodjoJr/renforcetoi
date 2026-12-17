"use client";
import { useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import ChampMotDePasse from "@/components/ChampMotDePasse";
import { KeyRound } from "lucide-react";

/** Changement de mot de passe depuis le profil : l'ancien mot de passe est vérifié d'abord. */
export default function ModifierMotDePasse() {
  const [ouvert, setOuvert] = useState(false);
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [chargement, setChargement] = useState(false);

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (nouveau !== confirmation) return setMessage({ ok: false, texte: "Les deux nouveaux mots de passe ne correspondent pas." });
    if (nouveau === actuel) return setMessage({ ok: false, texte: "Le nouveau mot de passe doit être différent de l'actuel." });
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setChargement(true);
    try {
      const email = (await supabase.auth.getUser()).data.user?.email;
      if (!email) return setMessage({ ok: false, texte: "Session expirée : reconnecte-toi." });
      const verif = await supabase.auth.signInWithPassword({ email, password: actuel });
      if (verif.error) return setMessage({ ok: false, texte: "Mot de passe actuel incorrect." });
      const { error } = await supabase.auth.updateUser({ password: nouveau });
      if (error) return setMessage({ ok: false, texte: "Impossible de changer le mot de passe. Réessaie." });
      setMessage({ ok: true, texte: "Mot de passe modifié." });
      setActuel("");
      setNouveau("");
      setConfirmation("");
    } finally {
      setChargement(false);
    }
  }

  return (
    <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
      <button onClick={() => setOuvert((v) => !v)} className="flex w-full items-center justify-between text-sm font-semibold text-neutral-700">
        <span className="flex items-center gap-1.5">
          <KeyRound size={16} /> Mot de passe
        </span>
        <span className="text-xs font-semibold text-orange-600">{ouvert ? "Annuler" : "Modifier"}</span>
      </button>
      {ouvert && (
        <form onSubmit={valider} className="mt-3 space-y-2">
          <ChampMotDePasse value={actuel} onChange={setActuel} placeholder="Mot de passe actuel" autoComplete="current-password" />
          <ChampMotDePasse value={nouveau} onChange={setNouveau} placeholder="Nouveau mot de passe (8 caractères min.)" autoComplete="new-password" minLength={8} />
          <ChampMotDePasse value={confirmation} onChange={setConfirmation} placeholder="Confirme le nouveau mot de passe" autoComplete="new-password" minLength={8} />
          {message && (
            <p className={`rounded-lg p-2 text-xs ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{message.texte}</p>
          )}
          <button type="submit" disabled={chargement} className="w-full rounded-xl bg-neutral-800 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {chargement ? "Enregistrement..." : "Enregistrer le nouveau mot de passe"}
          </button>
        </form>
      )}
    </section>
  );
}

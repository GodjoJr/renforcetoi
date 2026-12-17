"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";

/** Suppression définitive du compte, avec confirmation tapée. */
export default function SupprimerCompte() {
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function supprimer() {
    setEnCours(true);
    setErreur("");
    const res = await fetch("/api/compte", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: saisie }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) {
      setEnCours(false);
      setErreur(data?.error ?? "Suppression impossible hors ligne.");
      return;
    }
    // Compte supprimé : on efface aussi tout ce qui est stocké sur cet appareil.
    await getSupabaseClient()?.auth.signOut({ scope: "local" }).catch(() => {});
    localStorage.clear();
    naviguerEnRechargeant("/login?supprime=1");
  }

  if (!ouvert)
    return (
      <button onClick={() => setOuvert(true)} className="mt-3 w-full text-center text-xs text-neutral-400 underline">
        Supprimer mon compte
      </button>
    );

  return (
    <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-800">
        <Trash2 size={15} /> Supprimer définitivement mon compte
      </p>
      <p className="mt-1 text-xs text-rose-700">
        Ton compte, tes programmes, tes séances, ton compagnon et tes liens d&apos;amitié seront effacés. Cette action est irréversible.
      </p>
      <p className="mt-3 text-xs text-rose-800">
        Tape <span className="font-mono font-bold">SUPPRIMER</span> pour confirmer :
      </p>
      <input
        value={saisie}
        onChange={(e) => setSaisie(e.target.value.toUpperCase())}
        autoCapitalize="characters"
        className="mt-1 w-full rounded-lg border border-rose-200 bg-white px-3 py-2 font-mono text-sm"
      />
      {erreur && <p className="mt-2 text-xs text-rose-700">{erreur}</p>}
      <div className="mt-3 flex gap-2">
        <button
          onClick={supprimer}
          disabled={saisie !== "SUPPRIMER" || enCours}
          className="flex-1 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {enCours ? "Suppression…" : "Supprimer mon compte"}
        </button>
        <button
          onClick={() => {
            setOuvert(false);
            setSaisie("");
          }}
          className="rounded-xl border border-rose-200 bg-white px-4 text-sm text-rose-700"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

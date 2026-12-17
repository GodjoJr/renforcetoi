"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { libelleRecompense } from "@/lib/recompenses";
import dynamic from "next/dynamic";
import { chargerConfettis, ouRepli, Rien } from "@/lib/modulesDifferes";
const Confettis = dynamic(() => ouRepli(chargerConfettis().then((m) => m.default), Rien), { ssr: false });
import { Gift } from "lucide-react";

export default function CodeSecret() {
  const codesActives = useStore((s) => s.profile.codesActives) ?? [];
  const updateProfile = useStore((s) => s.updateProfile);
  const [code, setCode] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [fete, setFete] = useState(0);

  async function valider() {
    const saisi = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!saisi) return;
    if (codesActives.some((c) => c.code === saisi)) {
      setMessage({ ok: false, texte: "Tu as déjà utilisé ce code." });
      return;
    }
    setEnCours(true);
    setMessage(null);
    try {
      const res = await fetch("/api/codes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: saisi }) });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ ok: false, texte: data.error ?? "Code invalide." });
        return;
      }
      const actuels = useStore.getState().profile.codesActives ?? [];
      updateProfile({ codesActives: [...actuels, { code: data.code, recompenses: data.recompenses, date: new Date().toISOString() }] });
      setMessage({ ok: true, texte: `Code activé : ${data.recompenses.map(libelleRecompense).join(", ")} 🎉` });
      setCode("");
      setFete((n) => n + 1);
    } catch {
      setMessage({ ok: false, texte: "Impossible de vérifier le code. Vérifie ta connexion." });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
      {fete > 0 && <Confettis key={fete} />}
      <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
        <Gift size={16} /> Code secret
      </h2>
      <p className="mb-3 text-xs text-neutral-400">Tu as reçu un code ? Saisis-le pour débloquer une surprise.</p>
      {/* Pas de <form> ni d'indice « identifiant/mot de passe » : sinon Safari et les
          gestionnaires de mots de passe prennent ce champ pour un mot de passe
          et y proposent ou y enregistrent les identifiants du compte. */}
      <div className="flex gap-2">
        <input
          type="text"
          name="code-cadeau"
          id="code-cadeau"
          onKeyDown={(e) => {
            if (e.key === "Enter") valider();
          }}
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          data-form-type="other"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="BIENVENUE"
          className="min-w-0 flex-1 rounded-xl border border-neutral-200 p-2.5 text-sm uppercase"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={64}
        />
        <button type="button" onClick={valider} disabled={enCours || !code.trim()} className="rounded-xl bg-neutral-800 px-4 text-sm font-semibold text-white disabled:opacity-50">
          {enCours ? "..." : "Valider"}
        </button>
      </div>
      {message && (
        <p className={`mt-2 rounded-lg p-2 text-xs ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{message.texte}</p>
      )}
      {codesActives.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
          {codesActives.map((c) => (
            <li key={c.code} className="flex justify-between gap-2">
              <span className="font-mono font-semibold text-neutral-700">{c.code}</span>
              <span className="text-right">{c.recompenses.map(libelleRecompense).join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

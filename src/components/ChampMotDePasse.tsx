"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Champ mot de passe avec bouton pour afficher / masquer la saisie. */
export default function ChampMotDePasse({
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  minLength?: number;
}) {
  const [voir, setVoir] = useState(false);
  return (
    <div className="relative">
      <input
        type={voir ? "text" : "password"}
        required
        minLength={minLength}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-neutral-200 p-3 pr-11 text-sm"
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setVoir((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-400"
        aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={voir}
      >
        {voir ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

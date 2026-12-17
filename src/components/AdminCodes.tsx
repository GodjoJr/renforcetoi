"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalogueRecompenses, libelleRecompense, normaliserCode, FORMAT_CODE } from "@/lib/recompenses";
import { Gift, Plus, Search, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { useVoirPlus } from "@/components/VoirPlus";

interface CodeAdmin {
  code: string;
  recompenses: string[];
  actif: boolean;
  cree_le: string;
  utilisations: number;
}

const CATALOGUE = catalogueRecompenses();
const emojiDe = (valeur: string) => CATALOGUE.find((e) => e.valeur === valeur)?.emoji ?? "🎁";

/** Gestion des codes secrets depuis la page admin. */
export default function AdminCodes() {
  const [codes, setCodes] = useState<CodeAdmin[] | null>(null);
  const pageCodes = useVoirPlus(codes ?? [], 10);
  const [erreurListe, setErreurListe] = useState("");
  const [code, setCode] = useState("");
  const [choix, setChoix] = useState<string[]>([]);
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const zone = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    const res = await fetch("/api/admin/codes", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setErreurListe(data.error ?? "Impossible de lire les codes.");
    setErreurListe("");
    setCodes(data.codes);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  // Ferme la liste déroulante quand on touche ailleurs.
  useEffect(() => {
    const fermer = (e: PointerEvent) => !zone.current?.contains(e.target as Node) && setOuvert(false);
    document.addEventListener("pointerdown", fermer);
    return () => document.removeEventListener("pointerdown", fermer);
  }, []);

  const resultats = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return CATALOGUE.filter((e) => !choix.includes(e.valeur) && (!q || `${e.libelle} ${e.groupe} ${e.valeur}`.toLowerCase().includes(q)));
  }, [recherche, choix]);

  const codeNormalise = normaliserCode(code);
  const codeValide = FORMAT_CODE.test(codeNormalise);

  async function creer() {
    setMessage(null);
    if (!codeValide) return setMessage({ ok: false, texte: "Code invalide : 3 à 32 caractères, lettres, chiffres, - ou _." });
    if (choix.length === 0) return setMessage({ ok: false, texte: "Choisis au moins une récompense." });
    setEnCours(true);
    const res = await fetch("/api/admin/codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: codeNormalise, recompenses: choix }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setMessage({ ok: false, texte: data.error ?? "Création impossible." });
    setMessage({ ok: true, texte: `Code ${codeNormalise} créé.` });
    setCode("");
    setChoix([]);
    charger();
  }

  async function basculer(c: CodeAdmin) {
    await fetch("/api/admin/codes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c.code, actif: !c.actif }) });
    charger();
  }

  async function supprimer(c: string) {
    await fetch(`/api/admin/codes?code=${encodeURIComponent(c)}`, { method: "DELETE" });
    setASupprimer(null);
    charger();
  }

  const groupes = ["Avatars", "Cadres", "Compagnon", "XP bonus"] as const;

  return (
    <section className="mt-8">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <Gift size={18} /> Codes secrets
      </h2>

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs font-semibold text-neutral-500" htmlFor="admin-code">
          CODE
        </label>
        <input
          id="admin-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="BIENVENUE"
          maxLength={32}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          className={clsx("w-full rounded-xl border p-2.5 font-mono text-sm uppercase", code && !codeValide ? "border-rose-300" : "border-neutral-200")}
        />

        <label className="mb-1 mt-3 block text-xs font-semibold text-neutral-500">Récompenses liées au code</label>
        {choix.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {choix.map((v) => (
              <span key={v} className="flex items-center gap-1 rounded-full bg-violet-100 py-0.5 pl-2 pr-1 text-xs font-medium text-violet-700">
                {emojiDe(v)} {libelleRecompense(v)}
                <button onClick={() => setChoix(choix.filter((x) => x !== v))} aria-label={`Retirer ${v}`} className="rounded-full p-0.5">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div ref={zone} className="relative">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-200 px-2.5">
            <Search size={16} className="shrink-0 text-neutral-400" />
            <input
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                setOuvert(true);
              }}
              onFocus={() => setOuvert(true)}
              placeholder="Rechercher : licorne, or, 500 XP…"
              className="w-full bg-transparent py-2.5 text-sm outline-none"
              role="combobox"
              aria-expanded={ouvert}
              aria-controls="liste-recompenses"
              autoComplete="off"
            />
          </div>
          {ouvert && (
            <div id="liste-recompenses" role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-lg">
              {resultats.length === 0 && <p className="p-3 text-xs text-neutral-400">Aucun résultat.</p>}
              {groupes.map((g) => {
                const items = resultats.filter((r) => r.groupe === g);
                if (items.length === 0) return null;
                return (
                  <div key={g}>
                    <p className="sticky top-0 bg-neutral-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">{g}</p>
                    {items.map((r) => (
                      <button
                        key={r.valeur}
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setChoix([...choix, r.valeur]);
                          setRecherche("");
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-neutral-50"
                      >
                        <span className="w-6 text-center text-lg">{r.emoji}</span>
                        {r.libelle}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {message && (
          <p className={clsx("mt-3 rounded-lg p-2 text-xs", message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700")}>{message.texte}</p>
        )}
        <button
          onClick={creer}
          disabled={enCours}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          <Plus size={16} /> {enCours ? "Création..." : "Créer le code"}
        </button>
      </div>

      {erreurListe && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{erreurListe}</p>}
      <ul className="mt-3 space-y-2">
        {codes?.length === 0 && <li className="text-sm text-neutral-400">Aucun code pour l&apos;instant.</li>}
        {pageCodes.visibles.map((c) => (
          <li key={c.code} className={clsx("rounded-xl p-3 shadow-sm", c.actif ? "bg-white" : "bg-neutral-100")}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className={clsx("font-mono text-sm font-bold", !c.actif && "text-neutral-400 line-through")}>{c.code}</p>
                <p className="mt-0.5 text-xs text-neutral-500">{c.recompenses.map((r) => `${emojiDe(r)} ${libelleRecompense(r)}`).join(" · ")}</p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  Utilisé {c.utilisations} fois · créé le {new Date(c.cree_le).toLocaleDateString("fr-FR")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => basculer(c)}
                  className={clsx("rounded-lg border px-2 py-1 text-xs font-medium", c.actif ? "border-neutral-200 text-amber-700" : "border-emerald-300 text-emerald-700")}
                >
                  {c.actif ? "Désactiver" : "Activer"}
                </button>
                {aSupprimer === c.code ? (
                  <button onClick={() => supprimer(c.code)} className="rounded-lg bg-red-600 px-2 py-1 text-xs font-semibold text-white">
                    Confirmer
                  </button>
                ) : (
                  <button onClick={() => setASupprimer(c.code)} aria-label={`Supprimer ${c.code}`} className="rounded-lg border border-neutral-200 p-1.5 text-red-600">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {pageCodes.bouton}
      <p className="mt-2 text-[11px] text-neutral-400">
        Supprimer ou désactiver un code empêche de nouvelles utilisations ; les comptes qui l&apos;ont déjà utilisé gardent leurs récompenses.
      </p>
    </section>
  );
}

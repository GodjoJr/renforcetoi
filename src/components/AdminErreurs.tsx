"use client";
import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useVoirPlus } from "@/components/VoirPlus";

interface ErreurApp {
  id: number;
  prenom: string | null;
  message: string;
  pile: string | null;
  page: string | null;
  appareil: string | null;
  version: string | null;
  cree_le: string;
}

const appareilCourt = (ua: string | null) =>
  !ua ? "" : /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Autre";

/** Admin → Erreurs : plantages remontés automatiquement par l'app. */
export default function AdminErreurs({ onNombre }: { onNombre?: (n: number) => void }) {
  const [erreurs, setErreurs] = useState<ErreurApp[] | null>(null);
  const [probleme, setProbleme] = useState("");
  const [ouverte, setOuverte] = useState<number | null>(null);
  const page = useVoirPlus(erreurs ?? [], 10);

  const charger = useCallback(async () => {
    const res = await fetch("/api/admin/erreurs", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      setErreurs(data.erreurs);
      onNombre?.(data.erreurs.length);
    } else setProbleme(`${data?.error ?? "Erreurs indisponibles."} (code ${res?.status ?? "réseau"})`);
  }, [onNombre]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function supprimer(id: number | "tout") {
    if (!confirm(id === "tout" ? "Supprimer toutes les erreurs ?" : "Supprimer cette erreur ?")) return;
    const res = await fetch(`/api/admin/erreurs?${id === "tout" ? "tout=1" : `id=${id}`}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return;
    const reste = id === "tout" ? [] : (erreurs ?? []).filter((e) => e.id !== id);
    setErreurs(reste);
    onNombre?.(reste.length);
  }

  if (probleme) return <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{probleme}</p>;
  if (!erreurs) return <p className="text-sm text-neutral-400">Chargement…</p>;
  if (erreurs.length === 0) return <p className="rounded-xl bg-white p-4 text-sm text-neutral-400 shadow-sm">Aucune erreur remontée. 🎉</p>;

  return (
    <div>
      <button onClick={() => supprimer("tout")} className="mb-2 ml-auto block text-xs font-semibold text-rose-600">
        Tout supprimer
      </button>
      <ul className="space-y-2">
        {page.visibles.map((e) => (
          <li key={e.id} className="rounded-xl bg-white p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-neutral-400">
                <span className="font-semibold text-neutral-700">{e.prenom ?? "Compte supprimé"}</span> ·{" "}
                {new Date(e.cree_le).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {e.appareil && ` · ${appareilCourt(e.appareil)}`}
                {e.version && ` · v${e.version}`}
                {e.page && ` · ${e.page}`}
              </p>
              <button onClick={() => supprimer(e.id)} aria-label="Supprimer l'erreur" className="shrink-0 text-neutral-300">
                <Trash2 size={15} />
              </button>
            </div>
            <p className="mt-1.5 break-words font-mono text-xs text-rose-700">{e.message}</p>
            {e.pile && (
              <>
                <button onClick={() => setOuverte(ouverte === e.id ? null : e.id)} className="mt-1 text-xs font-semibold text-orange-600">
                  {ouverte === e.id ? "Masquer les détails" : "Voir les détails"}
                </button>
                {ouverte === e.id && (
                  <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-neutral-50 p-2 font-mono text-[10px] text-neutral-600">{e.pile}</pre>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {page.bouton}
    </div>
  );
}

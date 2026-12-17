"use client";
import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import clsx from "clsx";
import { useVoirPlus } from "@/components/VoirPlus";

interface Signalement {
  id: number;
  prenom: string | null;
  message: string;
  page: string | null;
  appareil: string | null;
  cree_le: string;
}

const appareilCourt = (ua: string | null) =>
  !ua ? "" : /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Autre";

/** Admin → Messagerie : signalements envoyés depuis le Profil. */
export default function AdminMessagerie({ onNombre }: { onNombre?: (n: number) => void }) {
  const [messages, setMessages] = useState<Signalement[] | null>(null);
  const [erreur, setErreur] = useState("");
  const [ouverts, setOuverts] = useState<Set<number>>(new Set());
  const page = useVoirPlus(messages ?? [], 10);

  const charger = useCallback(async () => {
    const res = await fetch("/api/admin/signalements", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      setMessages(data.messages);
      onNombre?.(data.messages.length);
    } else setErreur(`${data?.error ?? "Messagerie indisponible."} (code ${res?.status ?? "réseau"})`);
  }, [onNombre]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function supprimer(m: Signalement) {
    if (!confirm("Supprimer ce message ? Cette action est définitive.")) return;
    const res = await fetch(`/api/admin/signalements?id=${m.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) {
      const reste = (messages ?? []).filter((x) => x.id !== m.id);
      setMessages(reste);
      onNombre?.(reste.length);
    }
  }

  if (erreur) return <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{erreur}</p>;
  if (!messages) return <p className="text-sm text-neutral-400">Chargement…</p>;
  if (messages.length === 0) return <p className="rounded-xl bg-white p-4 text-sm text-neutral-400 shadow-sm">Aucun message pour l&apos;instant.</p>;

  return (
    <div>
      <ul className="space-y-2">
        {page.visibles.map((m) => (
          <li key={m.id} className="rounded-xl bg-white p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-neutral-400">
                <span className="font-semibold text-neutral-700">{m.prenom ?? "Compte supprimé"}</span> ·{" "}
                {new Date(m.cree_le).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {m.appareil && ` · ${appareilCourt(m.appareil)}`}
              </p>
              <button onClick={() => supprimer(m)} aria-label="Supprimer le message" className="shrink-0 text-neutral-300">
                <Trash2 size={15} />
              </button>
            </div>
            {(() => {
              // Message long : replié sur 4 lignes, à ouvrir d'un appui.
              const long = m.message.length > 220 || m.message.split("\n").length > 4;
              const ouvert = ouverts.has(m.id);
              return (
                <>
                  <p className={clsx("mt-1.5 whitespace-pre-line break-words text-sm", long && !ouvert && "line-clamp-4")}>{m.message}</p>
                  {long && (
                    <button
                      onClick={() =>
                        setOuverts((o) => {
                          const n = new Set(o);
                          if (ouvert) n.delete(m.id);
                          else n.add(m.id);
                          return n;
                        })
                      }
                      className="mt-1 text-xs font-semibold text-orange-600"
                    >
                      {ouvert ? "Réduire" : "Lire la suite"}
                    </button>
                  )}
                </>
              );
            })()}
          </li>
        ))}
      </ul>
      {page.bouton}
    </div>
  );
}

"use client";
import { useState } from "react";
import clsx from "clsx";
import { ChevronDown, Clock, MessageCircle, Send, Trash2 } from "lucide-react";
import Avatar from "@/components/Avatar";
import { REACTIONS, type Evenement, type Membre, type MessageClub } from "@/lib/club";

export interface ReactionAffichee {
  emoji: string;
  qui: string[];
  ids: string[];
  moi: boolean;
}
export type SeanceDuFil = Evenement & { reactions: ReactionAffichee[]; messages?: MessageClub[] };

export function depuis(quand: string): string {
  const min = Math.round((Date.now() - new Date(quand).getTime()) / 60000);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return j === 1 ? "hier" : `il y a ${j} jours`;
}

/**
 * Séance terminée dans le fil du Club : bandeau compact (qui, quelle séance,
 * commentaire de fin) qui se déplie sur les exercices, les émojis et les messages.
 */
export default function BandeauSeance({
  e,
  membre,
  moiId,
  admin = false,
  horsLigne,
  onReagir,
  onMessage,
  onSupprimerMessage,
  nouveau = false,
}: {
  e: SeanceDuFil;
  membre: (id: string) => Membre | undefined;
  moiId: string;
  admin?: boolean; // un admin peut supprimer n'importe quel message (modération)
  horsLigne: boolean;
  onReagir: (emoji: string) => void;
  onMessage: (texte: string) => Promise<string | null>; // message d'erreur éventuel
  onSupprimerMessage: (id: string) => void;
  nouveau?: boolean; // réaction ou message reçu depuis la dernière visite : mis en avant et déplié
}) {
  const [ouvert, setOuvert] = useState(nouveau);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const m = membre(e.membreId)!;
  const moi = m.id === moiId;
  const titre = e.texte.match(/« (.*) »/)?.[1] ?? "Séance";
  const messages = (e.messages ?? []).filter((x) => membre(x.membreId));
  const maReaction = e.reactions.find((r) => r.moi)?.emoji;

  async function envoyer(ev: React.FormEvent) {
    ev.preventDefault();
    if (!texte.trim() || envoi) return;
    setEnvoi(true);
    const err = await onMessage(texte);
    setEnvoi(false);
    setErreur(err ?? "");
    if (!err) setTexte("");
  }

  return (
    <article id={`seance-${e.id}`} className={clsx("scroll-mt-4 overflow-hidden rounded-2xl bg-white shadow-sm", nouveau && "ring-2 ring-orange-400")}>
      <button onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="flex w-full items-start gap-3 p-3 text-left">
        <Avatar avatarId={m.avatarId} cadreId={m.cadreId} taille="xs" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5 text-sm">
            <span className="font-semibold">{moi ? "Toi" : m.prenom}</span>
            <span className="text-[11px] text-neutral-400">· {depuis(e.quand)}</span>
          </p>
          <p className="truncate text-sm font-medium text-neutral-800">✅ {titre}</p>
          {e.commentaire && <p className={clsx("mt-1 text-xs italic text-neutral-600", !ouvert && "line-clamp-1")}>« {e.commentaire} »</p>}
          {(e.reactions.length > 0 || messages.length > 0 || e.etapes?.length) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {e.etapes?.map((x) => (
                <span key={x} className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                  {x}
                </span>
              ))}
              {e.reactions.map((r) => (
                <span key={r.emoji} title={r.qui.join(", ")} className={clsx("rounded-full px-1.5 py-0.5 text-[11px]", r.moi ? "bg-orange-100 ring-1 ring-orange-300" : "bg-neutral-100")}>
                  {r.emoji} {r.qui.length}
                </span>
              ))}
              {messages.length > 0 && (
                <span className="flex items-center gap-0.5 rounded-full bg-sky-50 px-1.5 py-0.5 text-[11px] text-sky-700">
                  <MessageCircle size={11} /> {messages.length}
                </span>
              )}
            </div>
          )}
        </div>
        <ChevronDown size={16} className={clsx("mt-1 shrink-0 text-neutral-400 transition-transform", ouvert && "rotate-180")} />
      </button>

      {ouvert && (
        <div className="space-y-3 border-t border-neutral-100 px-3 pb-3 pt-2.5">
          {e.seance && e.seance.exercices.length > 0 && (
            <div>
              <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                Exercices <span className="flex items-center gap-0.5 font-normal normal-case"><Clock size={11} /> ~{e.seance.duree} min</span>
              </p>
              <ol className="space-y-0.5">
                {e.seance.exercices.map((x, i) => (
                  <li key={i} className="flex justify-between gap-2 text-xs">
                    <span className="text-neutral-700">{i + 1}. {x.nom}</span>
                    <span className="shrink-0 text-neutral-500">{x.detail}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div data-zone="echanges" className="space-y-3">
          {!moi && !horsLigne && (
            <div className="flex gap-1">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => onReagir(emoji)}
                  aria-label={`Réagir ${emoji}`}
                  aria-pressed={maReaction === emoji}
                  className={clsx("rounded-full px-2 py-1 text-lg transition-transform active:scale-125", maReaction === emoji ? "bg-orange-100 ring-1 ring-orange-300" : "bg-neutral-50")}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {messages.length > 0 && (
            <ul className="space-y-1.5">
              {messages.map((x) => {
                const auteur = membre(x.membreId)!;
                const deMoi = x.membreId === moiId;
                return (
                  <li key={x.id} className="flex items-start gap-2">
                    <Avatar avatarId={auteur.avatarId} cadreId={auteur.cadreId} taille="xs" />
                    <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-neutral-100 px-2.5 py-1.5">
                      <p className="text-[11px] font-semibold text-neutral-600">
                        {deMoi ? "Toi" : auteur.prenom} <span className="font-normal text-neutral-400">· {depuis(x.quand)}</span>
                      </p>
                      <p className="whitespace-pre-line break-words text-sm text-neutral-800">{x.texte}</p>
                    </div>
                    {(deMoi || admin) && !horsLigne && (
                      <button
                        onClick={() => (deMoi || confirm(`Supprimer le message de ${auteur.prenom} ?`)) && onSupprimerMessage(x.id)}
                        aria-label={deMoi ? "Supprimer mon message" : `Supprimer le message de ${auteur.prenom} (admin)`}
                        className="mt-1 text-neutral-300 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {!horsLigne && (
            <form onSubmit={envoyer} className="flex gap-2">
              <input
                value={texte}
                onChange={(x) => setTexte(x.target.value)}
                maxLength={280}
                placeholder={moi ? "Répondre à tes amis…" : `Un mot pour ${m.prenom} ?`}
                aria-label="Écrire un message"
                className="min-w-0 flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm"
              />
              <button disabled={!texte.trim() || envoi} aria-label="Envoyer" className="rounded-xl bg-orange-500 px-3 text-white disabled:opacity-40">
                <Send size={16} />
              </button>
            </form>
          )}
          </div>
          {erreur && <p className="text-xs text-rose-600">{erreur}</p>}
        </div>
      )}
    </article>
  );
}

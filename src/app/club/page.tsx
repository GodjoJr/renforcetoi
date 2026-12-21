"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy, Gift, Share2, UserPlus, WifiOff, X } from "lucide-react";
import clsx from "clsx";
import Avatar from "@/components/Avatar";
import { useVoirPlus } from "@/components/VoirPlus";
import { useStore } from "@/lib/store";
import { REACTIONS, type Evenement, type Membre } from "@/lib/club";
import { TITRES_POSSIBLES } from "@/lib/titres";
import { AVATAR_PARRAINAGE_ID } from "@/lib/avatars";

interface ReactionAffichee {
  emoji: string;
  qui: string[];
  ids: string[];
  moi: boolean;
}
interface Club {
  moi: string;
  membres: Membre[];
  evenements: (Evenement & { reactions: ReactionAffichee[] })[];
  parrainage: { code: string; filleuls: { prenom: string; seances: number }[]; objectif: number; recompense: boolean };
}

const CLE_CACHE = "renforcetoi-club";

function depuis(quand: string): string {
  const min = Math.round((Date.now() - new Date(quand).getTime()) / 60000);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return j === 1 ? "hier" : `il y a ${j} jours`;
}

export default function ClubPage() {
  const [club, setClub] = useState<Club | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [copie, setCopie] = useState(false);
  const codesActives = useStore((s) => s.profile.codesActives);
  const updateProfile = useStore((s) => s.updateProfile);
  const masquer = useStore((s) => !!s.profile.masquerPersonnages);
  const [codeAmi, setCodeAmi] = useState("");
  const [messageAmi, setMessageAmi] = useState("");
  const [picker, setPicker] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const res = await fetch("/api/club", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data: Club = await res.json();
      setClub(data);
      setHorsLigne(false);
      localStorage.setItem(CLE_CACHE, JSON.stringify(data));
    } catch {
      const cache = localStorage.getItem(CLE_CACHE);
      if (cache) setClub(JSON.parse(cache));
      setHorsLigne(true);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  // Parrainage réussi : l'avatar exclusif est ajouté au profil (et synchronisé).
  useEffect(() => {
    if (!club?.parrainage.recompense || codesActives?.some((c) => c.code === "PARRAINAGE")) return;
    updateProfile({
      codesActives: [...(codesActives ?? []), { code: "PARRAINAGE", recompenses: [`avatar:${AVATAR_PARRAINAGE_ID}`], date: new Date().toISOString() }],
    });
  }, [club, codesActives, updateProfile]);

  async function reagir(e: Club["evenements"][number], emoji: string) {
    if (!club) return;
    const dejaLa = e.reactions.find((r) => r.moi)?.emoji;
    const nouvel = dejaLa === emoji ? null : emoji;
    // Mise à jour immédiate de l'affichage, puis envoi.
    const moiPrenom = club.membres.find((m) => m.id === club.moi)?.prenom ?? "Moi";
    const reactions = e.reactions
      .map((r) => (r.moi ? { ...r, moi: false, qui: r.qui.filter((_, i) => r.ids[i] !== club.moi), ids: r.ids.filter((id) => id !== club.moi) } : r))
      .filter((r) => r.ids.length > 0);
    if (nouvel) {
      const x = reactions.find((r) => r.emoji === nouvel);
      if (x) Object.assign(x, { moi: true, qui: [...x.qui, moiPrenom], ids: [...x.ids, club.moi] });
      else reactions.push({ emoji: nouvel, qui: [moiPrenom], ids: [club.moi], moi: true });
    }
    setClub({ ...club, evenements: club.evenements.map((x) => (x.id === e.id ? { ...x, reactions } : x)) });
    fetch("/api/club/reaction", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evenement: e.id, emoji: nouvel }) }).catch(() => {});
  }

  async function ajouterAmi(e: React.FormEvent) {
    e.preventDefault();
    setMessageAmi("");
    const res = await fetch("/api/club/amis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: codeAmi }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      setMessageAmi(`${data.prenom} fait maintenant partie de tes amis !`);
      setCodeAmi("");
      charger();
    } else setMessageAmi(data?.error ?? "Ajout impossible hors ligne.");
  }

  async function retirerAmi(m: Membre) {
    if (!confirm(`Retirer ${m.prenom} de tes amis ?`)) return;
    await fetch(`/api/club/amis?id=${m.id}`, { method: "DELETE" }).catch(() => {});
    charger();
  }

  /** Invitation : lien d'inscription (code pré-rempli) + code, partagé ou copié. */
  function texteInvitation() {
    const code = club!.parrainage.code;
    const lien = `${window.location.origin}/login?invitation=${encodeURIComponent(code)}`;
    return `Rejoins-moi sur RenforceToi, le renfo pour les coureurs ! 💪\nInscris-toi ici : ${lien}\nMon code d'invitation : ${code}`;
  }
  async function copierInvitation() {
    if (!club) return;
    await navigator.clipboard.writeText(texteInvitation()).catch(() => {});
    setCopie(true);
    setTimeout(() => setCopie(false), 2500);
  }
  async function partager() {
    if (!club) return;
    if (navigator.share) await navigator.share({ title: "RenforceToi", text: texteInvitation() }).catch(() => {});
    else await copierInvitation();
  }

  // Fil filtré (réglage du Profil) puis paginé : 15 événements à la fois.
  const membresVisibles = (club?.membres ?? []).filter((m) => !(masquer && m.fictif));
  const filtres = (club?.evenements ?? []).filter((e) => membresVisibles.some((m) => m.id === e.membreId));
  const page = useVoirPlus(filtres, 15);

  if (!club)
    return (
      <div className="mx-auto max-w-md px-4 pt-6">
        <h1 className="text-2xl font-bold">Club</h1>
        <p className="mt-6 text-sm text-neutral-400">{horsLigne ? "Le club nécessite le réseau." : "Chargement…"}</p>
      </div>
    );

  // Réglage du Profil : personnages fictifs visibles ou non.
  const membres = club.membres.filter((m) => !(masquer && m.fictif));
  const membre = (id: string) => membres.find((m) => m.id === id);
  const evenements = page.visibles
    .map((e) => ({
      ...e,
      reactions: e.reactions
        .map((r) => {
          const garder = r.ids.map((id, i) => [id, r.qui[i]] as const).filter(([id]) => membre(id));
          return { ...r, ids: garder.map(([id]) => id), qui: garder.map(([, q]) => q) };
        })
        .filter((r) => r.ids.length > 0),
    }));

  // Fil regroupé par jour.
  const jourDe = (quand: string) => {
    const d = quand.slice(0, 10);
    const t = new Date().toISOString().slice(0, 10);
    const hier = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (d === t) return "Aujourd'hui";
    if (d === hier) return "Hier";
    return new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  };
  const groupes: { jour: string; items: typeof evenements }[] = [];
  for (const e of evenements) {
    const j = jourDe(e.quand);
    if (groupes.at(-1)?.jour === j) groupes.at(-1)!.items.push(e);
    else groupes.push({ jour: j, items: [e] });
  }

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Club</h1>
      {horsLigne && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-neutral-100 p-3 text-xs text-neutral-600">
          <WifiOff size={14} /> Hors ligne : dernier état connu du club.
        </p>
      )}

      {/* 1. Membres : rangée compacte */}
      <section className="-mx-4 mt-4 overflow-x-auto px-4 pb-1">
        <div className="flex gap-4">
          {membres.map((m) => (
            <div key={m.id} className="relative flex w-16 shrink-0 flex-col items-center text-center">
              {!m.fictif && m.id !== club.moi && (
                <button onClick={() => retirerAmi(m)} aria-label={`Retirer ${m.prenom}`} className="absolute -right-1 -top-1 z-10 rounded-full bg-white text-neutral-300 shadow-sm">
                  <X size={13} />
                </button>
              )}
              <Avatar avatarId={m.avatarId} cadreId={m.cadreId} taille="sm" />
              <span className="mt-1.5 w-full truncate text-xs font-semibold">{m.id === club.moi ? "Toi" : m.prenom}</span>
              <span className="text-[10px] text-neutral-400">Niv. {m.niveau}</span>
              {m.titre && <span className="mt-0.5 line-clamp-2 text-[9px] font-medium leading-tight text-amber-700">{m.titre}</span>}
            </div>
          ))}
        </div>
      </section>

      {/* 2. Fil d'activité, par jour */}
      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Activité</h2>
        {groupes.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-neutral-400 shadow-sm">Pas encore d&apos;activité : ajoute un ami ou fais ta prochaine séance !</p>
        )}
        {groupes.map((g) => (
          <div key={g.jour} className="mb-4">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400 first-letter:uppercase">{g.jour}</p>
            <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-sm">
              {g.items.map((e) => {
                const m = membre(e.membreId)!;
                const moi = m.id === club.moi;
                const ouvert = picker === e.id;
                return (
                  <div key={e.id} className="p-3">
                    <div className="flex items-start gap-3">
                      <Avatar avatarId={m.avatarId} cadreId={m.cadreId} taille="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug">
                          <span className="font-semibold">{moi ? "Tu" : m.prenom}</span>{" "}
                          {moi ? e.texte.replace(/^a /, "as ").replace(/^est /, "es ") : e.texte} {e.emoji}
                        </p>
                        {e.commentaire && (
                          <p className="mt-1.5 whitespace-pre-line break-words rounded-xl rounded-tl-sm bg-neutral-100 px-3 py-2 text-sm text-neutral-700">
                            {e.commentaire}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {e.reactions.map((r) => (
                            <span
                              key={r.emoji}
                              title={r.qui.join(", ")}
                              className={clsx("rounded-full px-2 py-0.5 text-xs", r.moi ? "bg-orange-100 ring-1 ring-orange-300" : "bg-neutral-100")}
                            >
                              {r.emoji} {r.qui.length}
                            </span>
                          ))}
                          <span className="text-[11px] text-neutral-400">{depuis(e.quand)}</span>
                          {!horsLigne && !moi && (
                            <button
                              onClick={() => setPicker(ouvert ? null : e.id)}
                              className="ml-auto rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500"
                              aria-label="Réagir"
                            >
                              {ouvert ? "✕" : "＋😊"}
                            </button>
                          )}
                        </div>
                        {ouvert && (
                          <div className="mt-2 flex gap-1">
                            {REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => {
                                  reagir(e, emoji);
                                  setPicker(null);
                                }}
                                aria-label={`Réagir ${emoji}`}
                                className={clsx(
                                  "rounded-full px-2 py-1 text-lg transition-transform active:scale-125",
                                  e.reactions.find((r) => r.moi)?.emoji === emoji ? "bg-orange-100" : "bg-neutral-50"
                                )}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {page.bouton}
      </section>

      {/* 3. Amis : code + ajout, réunis */}
      <section className="mt-2 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <UserPlus size={16} /> Amis
        </h2>
        <p className="mt-1 text-xs text-neutral-500">Partage ton code ou entre celui d&apos;un proche pour suivre vos séances.</p>
        <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
          <p className="text-xs font-semibold text-sky-900">Inviter un ami sur l&apos;application</p>
          <p className="mt-0.5 text-[11px] text-sky-800">
            Il reçoit le lien d&apos;inscription et ton code (déjà rempli s&apos;il ouvre le lien). Vous serez amis dans le Club.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="flex-1 rounded-lg bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-wider">{club.parrainage.code}</span>
            <button
              onClick={copierInvitation}
              aria-label="Copier le lien et le code"
              className="flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-2 text-sm font-semibold text-sky-700"
            >
              <Copy size={15} />
            </button>
            {"share" in navigator && (
              <button onClick={partager} className="flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white">
                <Share2 size={15} /> Inviter
              </button>
            )}
          </div>
          {copie && (
            <p role="status" className="mt-1.5 text-[11px] font-medium text-emerald-700">
              ✅ Lien et code copiés : colle-les dans un message.
            </p>
          )}
        </div>
        <form onSubmit={ajouterAmi} className="mt-2 flex gap-2">
          <input
            value={codeAmi}
            onChange={(e) => setCodeAmi(e.target.value.toUpperCase())}
            placeholder="Code d'un ami : AMI-XXXXXX"
            autoCapitalize="characters"
            className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 py-2 font-mono text-sm uppercase"
          />
          <button disabled={!codeAmi.trim() || horsLigne} className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Ajouter
          </button>
        </form>
        {messageAmi && <p className="mt-2 text-xs text-neutral-600">{messageAmi}</p>}
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-gradient-to-br from-sky-50 to-violet-50 p-3">
          <Gift size={16} className="mt-0.5 shrink-0 text-violet-500" />
          <div className="text-xs text-neutral-600">
            <p>
              <span className="font-semibold">Parrainage :</span> un proche qui s&apos;inscrit avec ton code et fait {club.parrainage.objectif} séances vous débloque l&apos;avatar 🦒.
            </p>
            {club.parrainage.filleuls.map((f) => (
              <p key={f.prenom} className="mt-1">
                {f.prenom} : {f.seances}/{club.parrainage.objectif} séances {f.seances >= club.parrainage.objectif && "✓"}
              </p>
            ))}
            {club.parrainage.recompense && <p className="mt-1 font-semibold text-emerald-700">🦒 Avatar débloqué !</p>}
          </div>
        </div>
      </section>

      {/* 4. Titres à obtenir (repliable) */}
      <details className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <summary className="cursor-pointer text-sm font-semibold text-neutral-700">Titres à obtenir</summary>
        <ul className="mt-2 space-y-1.5">
          {TITRES_POSSIBLES.map((t) => (
            <li key={t.nom} className="text-xs text-neutral-500">
              {t.emoji} <span className="font-medium text-neutral-700">{t.nom}</span> · {t.description}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

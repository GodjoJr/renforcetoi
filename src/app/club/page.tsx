"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy, Gift, Share2, UserPlus, WifiOff, X } from "lucide-react";
import clsx from "clsx";
import Avatar from "@/components/Avatar";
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

  async function partager() {
    if (!club) return;
    const texte = `Rejoins-moi sur RenforceToi ! Inscris-toi avec mon code ${club.parrainage.code} : https://renforcetoi.vercel.app`;
    if (navigator.share) await navigator.share({ text: texte }).catch(() => {});
    else {
      await navigator.clipboard.writeText(club.parrainage.code).catch(() => {});
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    }
  }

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
  const evenements = club.evenements
    .filter((e) => membre(e.membreId))
    .map((e) => ({
      ...e,
      reactions: e.reactions
        .map((r) => {
          const garder = r.ids.map((id, i) => [id, r.qui[i]] as const).filter(([id]) => membre(id));
          return { ...r, ids: garder.map(([id]) => id), qui: garder.map(([, q]) => q) };
        })
        .filter((r) => r.ids.length > 0),
    }));

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Club</h1>
      <p className="mb-4 text-sm text-neutral-500">Ce que font les membres, et de quoi les encourager.</p>
      {horsLigne && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-neutral-100 p-3 text-xs text-neutral-600">
          <WifiOff size={14} /> Hors ligne : dernier état connu du club.
        </p>
      )}

      {/* Membres */}
      <section className="-mx-4 mb-6 overflow-x-auto px-4">
        <div className="flex gap-3">
          {membres.map((m) => (
            <div key={m.id} className="relative flex w-24 shrink-0 flex-col items-center rounded-2xl bg-white p-3 text-center shadow-sm">
              {!m.fictif && m.id !== club.moi && (
                <button onClick={() => retirerAmi(m)} aria-label={`Retirer ${m.prenom}`} className="absolute right-1 top-1 text-neutral-300">
                  <X size={13} />
                </button>
              )}
              <Avatar avatarId={m.avatarId} cadreId={m.cadreId} taille="sm" />
              <span className="mt-2 text-sm font-semibold">{m.prenom}{m.id === club.moi && " (toi)"}</span>
              <span className="text-[11px] text-neutral-500">Niveau {m.niveau}</span>
              {m.titre && <span className="mt-1 text-[10px] font-medium leading-tight text-amber-700">{m.titre}</span>}
              {m.fictif && <span className="mt-1 rounded-full bg-neutral-100 px-1.5 text-[9px] text-neutral-400">personnage</span>}
            </div>
          ))}
        </div>
      </section>

      {/* Amis */}
      <section className="mb-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <UserPlus size={16} /> Ajouter un ami
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Entre le code ami d&apos;un proche inscrit : vous verrez l&apos;activité l&apos;un de l&apos;autre. Ton code est juste en dessous.
        </p>
        <form onSubmit={ajouterAmi} className="mt-3 flex gap-2">
          <input
            value={codeAmi}
            onChange={(e) => setCodeAmi(e.target.value.toUpperCase())}
            placeholder="AMI-XXXXXX"
            autoCapitalize="characters"
            className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 py-2 font-mono text-sm uppercase"
          />
          <button disabled={!codeAmi.trim() || horsLigne} className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Ajouter
          </button>
        </form>
        {messageAmi && <p className="mt-2 text-xs text-neutral-600">{messageAmi}</p>}
      </section>

      {/* Parrainage */}
      <section className="mb-6 rounded-2xl bg-gradient-to-br from-sky-50 to-violet-50 p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <Gift size={16} /> Ton code ami et parrainage
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Un proche déjà inscrit l&apos;ajoute dans « Ajouter un ami ». Un proche pas encore inscrit s&apos;inscrit avec ce code et fait {club.parrainage.objectif} séances : vous débloquez tous les deux l&apos;avatar exclusif 🦒.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="flex-1 rounded-lg bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-wider">{club.parrainage.code}</span>
          <button onClick={partager} className="flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white">
            {"share" in navigator ? <Share2 size={15} /> : <Copy size={15} />} {copie ? "Copié" : "Partager"}
          </button>
        </div>
        {club.parrainage.filleuls.map((f) => (
          <p key={f.prenom} className="mt-2 text-xs text-neutral-600">
            {f.prenom} : {f.seances}/{club.parrainage.objectif} séances {f.seances >= club.parrainage.objectif && "✓"}
          </p>
        ))}
        {club.parrainage.recompense && <p className="mt-2 text-xs font-semibold text-emerald-700">🦒 Avatar exclusif débloqué !</p>}
      </section>

      {/* Fil d'activité */}
      <h2 className="mb-2 text-sm font-semibold text-neutral-700">Activité récente</h2>
      <div className="space-y-2">
        {evenements.length === 0 && <p className="text-sm text-neutral-400">Pas encore d&apos;activité : ajoute un ami ou fais ta prochaine séance !</p>}
        {evenements.map((e) => {
          const m = membre(e.membreId);
          if (!m) return null;
          return (
            <div key={e.id} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex items-start gap-3">
                <Avatar avatarId={m.avatarId} cadreId={m.cadreId} taille="xs" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{m.id === club.moi ? "Tu" : m.prenom}</span>{" "}
                    {m.id === club.moi ? e.texte.replace(/^a /, "as ").replace(/^est /, "es ") : e.texte} {e.emoji}
                  </p>
                  <p className="text-[11px] text-neutral-400">{depuis(e.quand)}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {e.reactions.map((r) => (
                  <span
                    key={r.emoji}
                    title={r.qui.join(", ")}
                    className={clsx("rounded-full px-2 py-0.5 text-xs", r.moi ? "bg-orange-100 ring-1 ring-orange-300" : "bg-neutral-100")}
                  >
                    {r.emoji} {r.qui.length}
                  </span>
                ))}
                {!horsLigne && m.id !== club.moi && (
                  <span className="ml-auto flex gap-0.5">
                    {REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => reagir(e, emoji)}
                        aria-label={`Réagir ${emoji}`}
                        className={clsx("rounded-full px-1 text-base transition-transform active:scale-125", e.reactions.find((r) => r.moi)?.emoji === emoji ? "opacity-100" : "opacity-40")}
                      >
                        {emoji}
                      </button>
                    ))}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Titres à obtenir</h2>
        <ul className="space-y-1">
          {TITRES_POSSIBLES.map((t) => (
            <li key={t.nom} className="text-xs text-neutral-500">
              {t.emoji} <span className="font-medium text-neutral-700">{t.nom}</span> · {t.description}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

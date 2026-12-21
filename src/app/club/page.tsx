"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy, Gift, Share2, UserPlus, WifiOff, X } from "lucide-react";
import clsx from "clsx";
import Avatar from "@/components/Avatar";
import { useVoirPlus } from "@/components/VoirPlus";
import { useStore } from "@/lib/store";
import type { Membre } from "@/lib/club";
import BandeauSeance, { type SeanceDuFil } from "@/components/BandeauSeance";
import { CLE_CLUB_VU, clubVuLe, useNouveautesClub } from "@/lib/etatClub";
import { useVisiteNouveautes } from "@/lib/nouveautes";
import DemoClub from "@/components/DemoClub";
import type { NouveauteClub } from "@/lib/clubServeur";
import { AVATAR_PARRAINAGE_ID } from "@/lib/avatars";

interface Club {
  moi: string;
  admin?: boolean;
  membres: Membre[];
  evenements: SeanceDuFil[];
  parrainage: { code: string; filleuls: { prenom: string; seances: number }[]; objectif: number; recompense: boolean };
}

const CLE_CACHE = "renforcetoi-club";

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

  // Pourquoi la pastille : réactions et messages d'amis reçus depuis la dernière visite.
  const [nouveautes, setNouveautes] = useState<NouveauteClub[]>([]);
  const visite = useVisiteNouveautes((s) => s.etape !== null);
  const profil = useStore((s) => s.profile);
  const moiDemo: Membre = { id: "demo-moi", prenom: profil.prenom || "Toi", avatarId: profil.avatarId ?? "renard", cadreId: profil.cadreId ?? "aucun", niveau: 1, titre: null, titres: [], fictif: false };
  const [nbNouveautes, setNbNouveautes] = useState(3); // lignes affichées dans l'encart (+ « Voir plus »)
  useEffect(() => {
    useNouveautesClub.getState().set(0);
    const depuis = clubVuLe();
    fetch(`/api/club/nouveautes?depuis=${encodeURIComponent(depuis)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setNouveautes(d.nouveautes ?? []);
        localStorage.setItem(CLE_CLUB_VU, new Date().toISOString());
      })
      .catch(() => {});
  }, []);

  // Parrainage réussi : l'avatar exclusif est ajouté au profil (et synchronisé).
  useEffect(() => {
    if (!club?.parrainage.recompense || codesActives?.some((c) => c.code === "PARRAINAGE")) return;
    updateProfile({
      codesActives: [...(codesActives ?? []), { code: "PARRAINAGE", recompenses: [`avatar:${AVATAR_PARRAINAGE_ID}`], date: new Date().toISOString() }],
    });
  }, [club, codesActives, updateProfile]);

  async function envoyerMessage(e: SeanceDuFil, texte: string): Promise<string | null> {
    const res = await fetch("/api/club/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evenement: e.id, texte }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) return data?.error ?? "Message impossible (réseau ?).";
    setClub((c) =>
      c && {
        ...c,
        evenements: c.evenements.map((x) =>
          x.id === e.id ? { ...x, messages: [...(x.messages ?? []), { id: data.id, evenement: e.id, membreId: c.moi, texte: data.texte, quand: data.quand }] } : x
        ),
      }
    );
    return null;
  }

  function supprimerMessage(e: SeanceDuFil, id: string) {
    setClub((c) => c && { ...c, evenements: c.evenements.map((x) => (x.id === e.id ? { ...x, messages: (x.messages ?? []).filter((m) => m.id !== id) } : x)) });
    fetch(`/api/club/message?id=${id}`, { method: "DELETE" }).catch(() => {});
  }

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
        {visite && <DemoClub moi={moiDemo} />}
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

      {visite && <DemoClub moi={moiDemo} />}

      {nouveautes.length > 0 && !visite && (
        <section role="status" className="pop mt-5 rounded-2xl border border-orange-200 bg-orange-50 p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-orange-900">🔔 Depuis ta dernière visite ({nouveautes.length})</p>
            <button onClick={() => setNouveautes([])} className="text-xs font-medium text-orange-700 underline">
              OK
            </button>
          </div>
          <ul className="mt-1.5 max-h-64 space-y-1 overflow-y-auto">
            {nouveautes.slice(0, nbNouveautes).map((n, i) => {
              const titre = club.evenements.find((e) => e.id === n.evenement)?.texte.match(/« (.*) »/)?.[1] ?? "ta séance";
              return (
                <li key={i}>
                  <button
                    onClick={() => document.getElementById(`seance-${n.evenement}`)?.scrollIntoView({ behavior: "smooth" })}
                    className="w-full truncate text-left text-xs text-orange-950"
                  >
                    <span className="font-semibold">{n.prenom}</span>{" "}
                    {n.type === "reaction" ? (
                      <>
                        a réagi {n.emoji} à « {titre} »
                      </>
                    ) : (
                      <>
                        t&apos;a écrit sur « {titre} » : <span className="italic">“{n.texte}”</span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {nouveautes.length > nbNouveautes && (
            <button onClick={() => setNbNouveautes((n) => n + 10)} className="mt-1.5 text-[11px] font-semibold text-orange-800 underline">
              Voir plus ({nouveautes.length - nbNouveautes})
            </button>
          )}
        </section>
      )}

      {/* 2. Fil d'activité, par jour */}
      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Séances de tes amis</h2>
        {groupes.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-neutral-400 shadow-sm">Pas encore de séance : ajoute un ami ou fais ta prochaine séance !</p>
        )}
        {groupes.map((g) => (
          <div key={g.jour} className="mb-4">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400 first-letter:uppercase">{g.jour}</p>
            <div className="space-y-2">
              {g.items.map((e) => (
                <BandeauSeance
                  key={`${e.id}-${nouveautes.some((n) => n.evenement === e.id)}`}
                  e={e}
                  membre={membre}
                  moiId={club.moi}
                  admin={!!club.admin}
                  horsLigne={horsLigne}
                  onReagir={(emoji) => reagir(e, emoji)}
                  onMessage={(texte) => envoyerMessage(e, texte)}
                  onSupprimerMessage={(id) => supprimerMessage(e, id)}
                  nouveau={nouveautes.some((n) => n.evenement === e.id)}
                />
              ))}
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
        <div data-visite="inviter" className="mt-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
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
    </div>
  );
}

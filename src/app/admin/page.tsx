"use client";
import { useCallback, useEffect, useState } from "react";
import { useVoirPlus } from "@/components/VoirPlus";
import AdminMessagerie from "@/components/AdminMessagerie";
import AdminErreurs from "@/components/AdminErreurs";
import { useMessagesAdmin } from "@/lib/etatAdmin";
import Link from "next/link";
import { ChevronLeft, Shield, Ban, Trash2, KeyRound, Unlock, RefreshCw } from "lucide-react";
import clsx from "clsx";
import dynamic from "next/dynamic";
import { chargerAdminCodes, ouRepli } from "@/lib/modulesDifferes";
const AdminCodes = dynamic(() => ouRepli(chargerAdminCodes().then((m) => m.default)));

interface Utilisateur {
  id: string;
  email: string;
  prenom: string;
  creeLe: string;
  derniereConnexion: string | null;
  bloque: boolean;
  admin: boolean;
  moi: boolean;
}

type Action = "bloquer" | "debloquer" | "supprimer" | "reinitialiser";

const CONFIRMATIONS: Record<Action, (u: Utilisateur) => string> = {
  bloquer: (u) => `Bloquer ${u.email} ? Le compte sera déconnecté et ne pourra plus se connecter.`,
  debloquer: (u) => `Débloquer ${u.email} ?`,
  supprimer: (u) => `Supprimer définitivement ${u.email} ? Le compte et ses données serveur seront effacés. Action irréversible.`,
  reinitialiser: (u) => `Envoyer à ${u.email} un email pour choisir un nouveau mot de passe ?`,
};

const SUCCES: Record<Action, string> = {
  bloquer: "Compte bloqué.",
  debloquer: "Compte débloqué.",
  supprimer: "Compte supprimé.",
  reinitialiser: "Email de réinitialisation envoyé.",
};

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "jamais";

export default function AdminPage() {
  const [etat, setEtat] = useState<"chargement" | "refuse" | "ok">("chargement");
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [max, setMax] = useState(0);
  const pageUtilisateurs = useVoirPlus(utilisateurs, 10);
  const [onglet, setOnglet] = useState<"comptes" | "codes" | "messagerie" | "erreurs">("comptes");
  const [nbMessages, setNbMessages] = useState(0);
  const [actualisation, setActualisation] = useState(0);
  const [nbErreurs, setNbErreurs] = useState(0);
  // Pastille de l'onglet Profil : messages + erreurs en attente.
  useEffect(() => useMessagesAdmin.getState().set(nbMessages + nbErreurs), [nbMessages, nbErreurs]);
  const majNombreMessages = useCallback((n: number) => setNbMessages(n), []);
  const majNombreErreurs = useCallback((n: number) => setNbErreurs(n), []);
  const [confirmation, setConfirmation] = useState<{ u: Utilisateur; action: Action } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const res = await fetch("/api/admin/utilisateurs", { cache: "no-store" });
    if (!res.ok) return setEtat("refuse");
    const data = await res.json();
    setUtilisateurs(data.utilisateurs);
    setMax(data.maxUtilisateurs);
    setEtat("ok");
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  async function executer() {
    if (!confirmation) return;
    const { u, action } = confirmation;
    setEnCours(true);
    const res = await fetch("/api/admin/utilisateurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, action }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    setConfirmation(null);
    setMessage(res.ok ? { ok: true, texte: SUCCES[action] } : { ok: false, texte: data.error ?? "L'action a échoué." });
    charger();
  }

  if (etat === "chargement") return <main className="px-4 pt-6 text-sm text-neutral-500">Chargement...</main>;
  if (etat === "refuse")
    return (
      <main className="px-4 pt-6">
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-600 shadow-sm">Cette page est réservée aux administrateurs.</p>
        <Link href="/" className="mt-3 inline-block text-sm font-semibold text-orange-600">
          Retour à l&apos;accueil
        </Link>
      </main>
    );

  const actifs = utilisateurs.filter((u) => !u.bloque).length;

  return (
    <main className="px-4 pt-6">
      <Link href="/profil" className="mb-4 flex items-center gap-1 text-sm text-neutral-500">
        <ChevronLeft size={16} /> Profil
      </Link>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Shield size={20} /> Administration
        </h1>
        <button
          onClick={() => {
            charger();
            setActualisation((n) => n + 1); // recharge aussi la messagerie (et les codes)
          }}
          aria-label="Actualiser" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-600 shadow-sm">
          <RefreshCw size={16} />
        </button>
      </div>

      <div className="mb-4 flex rounded-full bg-neutral-100 p-1">
        {(
          [
            ["comptes", "Comptes"],
            ["codes", "Codes"],
            ["messagerie", `Messages${nbMessages ? ` (${nbMessages})` : ""}`],
            ["erreurs", `Erreurs${nbErreurs ? ` (${nbErreurs})` : ""}`],
          ] as const
        ).map(([id, nom]) => (
          <button
            key={id}
            onClick={() => setOnglet(id)}
            className={clsx("flex-1 rounded-full py-1.5 text-xs font-semibold", onglet === id ? "bg-white shadow-sm" : "text-neutral-500")}
          >
            {nom}
          </button>
        ))}
      </div>

      {onglet === "comptes" && (
      <>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-bold">
            {utilisateurs.length}
            <span className="text-sm font-normal text-neutral-400"> / {max}</span>
          </p>
          <p className="text-xs text-neutral-500">Comptes (limite d&apos;inscription)</p>
        </div>
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-bold">{actifs}</p>
          <p className="text-xs text-neutral-500">Comptes actifs</p>
        </div>
      </div>

      {message && (
        <p className={clsx("mb-3 rounded-xl p-3 text-sm", message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700")}>{message.texte}</p>
      )}

      <ul className="space-y-2">
        {pageUtilisateurs.visibles.map((u) => (
          <li key={u.id} className={clsx("rounded-xl p-3 shadow-sm", u.bloque ? "bg-rose-50" : "bg-white")}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {u.prenom || "Sans prénom"}
                  {u.moi && <span className="font-normal text-neutral-400"> (toi)</span>}
                </p>
                <p className="truncate text-xs text-neutral-500">{u.email}</p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  Inscrit le {date(u.creeLe)} · dernière connexion : {date(u.derniereConnexion)}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {u.admin && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">Admin</span>}
                {u.bloque && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Bloqué</span>}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                onClick={() => setConfirmation({ u, action: "reinitialiser" })}
                className="flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-600"
              >
                <KeyRound size={13} /> Mot de passe
              </button>
              {!u.moi && !u.admin && (
                <>
                  <button
                    onClick={() => setConfirmation({ u, action: u.bloque ? "debloquer" : "bloquer" })}
                    className="flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-xs font-medium text-amber-700"
                  >
                    {u.bloque ? <Unlock size={13} /> : <Ban size={13} />} {u.bloque ? "Débloquer" : "Bloquer"}
                  </button>
                  <button
                    onClick={() => setConfirmation({ u, action: "supprimer" })}
                    className="flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-xs font-medium text-red-600"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {pageUtilisateurs.bouton}
      </>
      )}

      {onglet === "codes" && <AdminCodes key={actualisation} />}
      {/* Toujours monté (masqué) pour afficher le nombre de messages dans l'onglet. */}
      <div className={onglet === "messagerie" ? "" : "hidden"}>
        <AdminMessagerie
          key={actualisation}
          onNombre={majNombreMessages}
        />
      </div>
      <div className={onglet === "erreurs" ? "" : "hidden"}>
        <AdminErreurs key={actualisation} onNombre={majNombreErreurs} />
      </div>

      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => !enCours && setConfirmation(null)}>
          <div className="mx-auto w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()} role="dialog">
            <p className="text-sm">{CONFIRMATIONS[confirmation.action](confirmation.u)}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button disabled={enCours} onClick={() => setConfirmation(null)} className="rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold">
                Annuler
              </button>
              <button
                disabled={enCours}
                onClick={executer}
                className={clsx(
                  "rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60",
                  confirmation.action === "supprimer" ? "bg-red-600" : "bg-neutral-800"
                )}
              >
                {enCours ? "..." : "Confirmer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

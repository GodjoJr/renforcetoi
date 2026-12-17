"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { activerPush, desactiverPush, etatPush, majHeurePush, type EtatPush } from "@/lib/push";
import { Bell, BellOff } from "lucide-react";

/** Rappels de séance par notification, même quand l'app est fermée. */
export default function RappelsPush() {
  const heure = useStore((s) => s.profile.heureRappel);
  const updateProfile = useStore((s) => s.updateProfile);
  const [etat, setEtat] = useState<EtatPush | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    etatPush().then(setEtat).catch(() => setEtat("indisponible"));
  }, []);

  async function basculer() {
    setErreur("");
    setEnCours(true);
    try {
      if (etat === "actif") {
        await desactiverPush();
        setEtat("inactif");
        updateProfile({ notificationsActivees: false });
      } else {
        const e = await activerPush(heure);
        setEtat(e);
        if (e === "actif") updateProfile({ notificationsActivees: true });
      }
    } catch (e) {
      setErreur((e as Error).message || "Activation impossible.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
        <Bell size={16} /> Rappels d&apos;entraînement
      </h2>
      <p className="mb-3 text-xs text-neutral-400">
        Une notification les jours de séance, à l&apos;heure choisie (à 30 min près), même quand l&apos;app est fermée. Jamais plus d&apos;une par jour.
      </p>

      {etat === "installer" && (
        <p className="mb-3 rounded-lg bg-sky-50 p-2.5 text-xs text-sky-800">
          Sur iPhone, ajoute d&apos;abord l&apos;app à l&apos;écran d&apos;accueil (Safari → Partager → « Sur l&apos;écran d&apos;accueil »), puis ouvre-la depuis l&apos;icône pour activer les rappels.
        </p>
      )}
      {etat === "indisponible" && <p className="mb-3 text-xs text-neutral-500">Ce navigateur ne permet pas les notifications.</p>}
      {etat === "refuse" && (
        <p className="mb-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">
          Les notifications sont bloquées pour RenforceToi. Autorise-les dans les réglages du téléphone (Réglages → Notifications → RenforceToi).
        </p>
      )}

      {(etat === "actif" || etat === "inactif") && (
        <button
          onClick={basculer}
          disabled={enCours}
          className={`mb-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 ${
            etat === "actif" ? "border border-neutral-200 text-neutral-600" : "bg-orange-500 text-white"
          }`}
        >
          {etat === "actif" ? <BellOff size={16} /> : <Bell size={16} />}
          {enCours ? "..." : etat === "actif" ? "Désactiver les rappels sur cet appareil" : "Activer les rappels"}
        </button>
      )}
      {erreur && <p className="mb-3 text-xs text-red-600">{erreur}</p>}

      <label className="flex items-center justify-between text-sm">
        Heure du rappel
        <input
          type="time"
          value={heure}
          onChange={(e) => {
            updateProfile({ heureRappel: e.target.value });
            majHeurePush(e.target.value);
          }}
          className="rounded-lg border border-neutral-200 p-1.5 text-sm"
        />
      </label>
    </section>
  );
}

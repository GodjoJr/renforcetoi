"use client";
import { useEffect } from "react";
import { useStore, getProchaineSession } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";

// Rappels locaux simples via l'API Notification du navigateur.
// Limite connue : sur iOS, les notifications pour les PWA installées sur
// l'écran d'accueil nécessitent iOS 16.4+ et que l'app ait été ouverte
// récemment ; il n'y a pas de notification "push" sans backend serveur.
export default function NotificationManager() {
  const { profile, programs } = useStore(useShallow((s) => ({ profile: s.profile, programs: s.programs })));

  useEffect(() => {
    if (!profile.notificationsActivees) return;
    if (typeof Notification === "undefined") return;

    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    const checkAndNotify = () => {
      if (Notification.permission !== "granted") return;
      const now = new Date();
      const [h, m] = profile.heureRappel.split(":").map(Number);
      if (now.getHours() !== h || now.getMinutes() !== m) return;

      const prochaine = getProchaineSession(programs);
      if (!prochaine) return;
      const today = now.toISOString().slice(0, 10);
      if (prochaine.date !== today) return;

      const key = `rappel-envoye-${today}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");

      new Notification("RenforceToi", {
        body: `C'est l'heure de ta séance : ${prochaine.titre}`,
        icon: "/icons/icon-192.png",
      });
    };

    const interval = setInterval(checkAndNotify, 60_000);
    return () => clearInterval(interval);
  }, [profile.notificationsActivees, profile.heureRappel, programs]);

  return null;
}

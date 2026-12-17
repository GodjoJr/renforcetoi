"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Petit bandeau en haut de l'écran quand l'appareil n'a pas de réseau. */
export default function BandeauHorsLigne() {
  const [horsLigne, setHorsLigne] = useState(false);
  useEffect(() => {
    const maj = () => setHorsLigne(!navigator.onLine);
    maj();
    window.addEventListener("online", maj);
    window.addEventListener("offline", maj);
    return () => {
      window.removeEventListener("online", maj);
      window.removeEventListener("offline", maj);
    };
  }, []);
  if (!horsLigne) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-1.5 bg-neutral-800 px-3 py-1.5 text-xs font-medium text-white"
      style={{ paddingTop: "calc(0.375rem + env(safe-area-inset-top))" }}
    >
      <WifiOff size={13} /> Hors ligne : l&apos;app fonctionne, tes séances seront synchronisées au retour du réseau
    </div>
  );
}

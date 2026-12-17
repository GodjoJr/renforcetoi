"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import clsx from "clsx";

const CLE = "renforcetoi-theme";

function appliquer(sombre: boolean) {
  document.documentElement.classList.toggle("dark", sombre);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", sombre ? "#0e0e10" : "#FF6B4A");
}

/** Interrupteur jour / nuit. Le choix est propre à l'appareil (localStorage). */
export default function ThemeToggle() {
  const [sombre, setSombre] = useState(false);

  useEffect(() => {
    const actif = document.documentElement.classList.contains("dark");
    setSombre(actif);
    appliquer(actif);
  }, []);

  function basculer() {
    const suivant = !sombre;
    setSombre(suivant);
    appliquer(suivant);
    try {
      localStorage.setItem(CLE, suivant ? "sombre" : "clair");
    } catch {
      // stockage indisponible : le thème s'applique seulement pour cette session
    }
  }

  return (
    <section className="mb-6 flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold text-neutral-700">Thème</h2>
        <p className="text-xs text-neutral-400">{sombre ? "Mode nuit activé" : "Mode jour activé"}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={sombre}
        aria-label="Activer le mode nuit"
        onClick={basculer}
        className={clsx(
          "relative h-9 w-[4.5rem] shrink-0 overflow-hidden rounded-full transition-colors duration-500",
          sombre ? "bg-gradient-to-r from-indigo-900 to-slate-800" : "bg-gradient-to-r from-sky-300 to-amber-200"
        )}
      >
        {/* étoiles en mode nuit */}
        <span className={clsx("absolute left-3 top-2 h-1 w-1 rounded-full bg-slate-100 transition-opacity duration-500", sombre ? "opacity-90" : "opacity-0")} />
        <span className={clsx("absolute left-6 top-5 h-0.5 w-0.5 rounded-full bg-slate-100 transition-opacity duration-700", sombre ? "opacity-80" : "opacity-0")} />
        <span className={clsx("absolute left-9 top-2.5 h-0.5 w-0.5 rounded-full bg-slate-100 transition-opacity duration-300", sombre ? "opacity-70" : "opacity-0")} />
        <span
          className={clsx(
            "absolute top-1 flex h-7 w-7 items-center justify-center rounded-full shadow transition-all duration-500",
            sombre ? "left-[2.375rem] bg-slate-200 text-indigo-900" : "left-1 bg-amber-400 text-white"
          )}
        >
          {sombre ? <Moon size={15} fill="currentColor" /> : <Sun size={15} />}
        </span>
      </button>
    </section>
  );
}

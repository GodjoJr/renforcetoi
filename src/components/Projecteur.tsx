"use client";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";

/**
 * Voile gris percé autour d'un élément (sélecteur CSS) et bulle blanche qui le
 * désigne. Sans élément trouvé : voile complet, bulle en bas. Seul l'élément
 * éclairé reste cliquable. Utilisé par le tutoriel et la visite des nouveautés.
 */
export default function Projecteur({
  selecteur,
  defiler = false,
  label,
  entete,
  texte,
  indication,
  pied,
}: {
  selecteur?: string;
  defiler?: boolean; // amène l'élément à l'écran (éléments hors du menu)
  label: string;
  entete: string;
  texte: ReactNode;
  indication?: (enHaut: boolean) => ReactNode; // ligne sous le texte (« 👇 Touche… »)
  pied: ReactNode; // boutons
}) {
  const [cadre, setCadre] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!selecteur) return setCadre(null);
    const mesurer = () => {
      const el = document.querySelector(selecteur);
      setCadre(el ? el.getBoundingClientRect() : null);
    };
    if (defiler) {
      const el = document.querySelector(selecteur);
      const amener = (x: Element | null) => x?.scrollIntoView({ block: x.getBoundingClientRect().height > window.innerHeight * 0.45 ? "start" : "center" });
      if (el) amener(el);
      else setTimeout(() => amener(document.querySelector(selecteur)), 500); // page en cours de chargement
    }
    mesurer();
    const t = setInterval(mesurer, 400); // suit les changements de mise en page (clavier, rotation, chargement)
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", mesurer, { passive: true });
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer);
    };
  }, [selecteur, defiler]);

  const m = 6; // marge autour de la zone éclairée
  const trou = cadre && { x: cadre.left - m, y: cadre.top - m, l: cadre.width + 2 * m, h: cadre.height + 2 * m };
  const voile = "pointer-events-auto fixed bg-black/55";
  // Élément très haut (séance dépliée…) : bulle en bas de l'écran, l'élément reste lisible au-dessus.
  const grand = !!trou && trou.h > window.innerHeight * 0.45;
  const enHaut = !!trou && !grand && trou.y + trou.h / 2 < window.innerHeight / 2;

  return (
    <div role="dialog" aria-label={label} className="pointer-events-none fixed inset-0 z-[70]">
      {/* Voile en 4 morceaux autour du trou : tout est bloqué sauf l'élément éclairé. */}
      {trou ? (
        <>
          <div className={clsx(voile, "inset-x-0 top-0 z-[70]")} style={{ height: Math.max(0, trou.y) }} />
          <div className={clsx(voile, "inset-x-0 bottom-0 z-[70]")} style={{ top: trou.y + trou.h }} />
          <div className={clsx(voile, "left-0 z-[70]")} style={{ top: trou.y, height: trou.h, width: Math.max(0, trou.x) }} />
          <div className={clsx(voile, "right-0 z-[70]")} style={{ top: trou.y, height: trou.h, left: trou.x + trou.l }} />
          <div className="pointer-events-none fixed z-[70] rounded-2xl ring-4 ring-white" style={{ left: trou.x, top: trou.y, width: trou.l, height: trou.h }} />
        </>
      ) : (
        <div className={clsx(voile, "inset-0 z-[70]")} />
      )}

      <div
        className="pop pointer-events-auto fixed inset-x-4 z-[71] mx-auto max-w-sm"
        style={
          trou && !grand
            ? enHaut
              ? { top: Math.min(trou.y + trou.h + 16, window.innerHeight - 220) }
              : { bottom: Math.min(window.innerHeight - trou.y + 16, window.innerHeight - 220) }
            : { bottom: "calc(6rem + env(safe-area-inset-bottom))" }
        }
      >
        <div className="relative rounded-2xl bg-white p-4 shadow-xl">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">{entete}</p>
          <div className="mt-1 text-sm text-neutral-800">{texte}</div>
          {indication?.(enHaut)}
          <div className="mt-3 flex items-center gap-2">{pied}</div>
          {trou && !grand && (
            <span
              className={clsx("absolute h-4 w-4 -translate-x-1/2 rotate-45 bg-white", enHaut ? "-top-2" : "-bottom-2")}
              style={{ left: Math.min(Math.max(trou.x + trou.l / 2 - 16, 24), window.innerWidth - 56) }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

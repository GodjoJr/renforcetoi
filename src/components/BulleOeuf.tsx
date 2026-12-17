"use client";
import { useEffect, useState, type RefObject } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Pixels } from "@/components/Oeufs";
import { spriteOeuf, type Espece } from "@/lib/compagnon";

const CLE_PLUS_TARD = "renforcetoi-oeuf-plus-tard";

/**
 * Œuf pas encore éclos : voile et bulle de BD au-dessus de tout (positionnés
 * sur la pastille du compagnon), avec un lien vers sa page. « Plus tard »
 * la masque jusqu'à la prochaine ouverture de l'app.
 */
export default function BulleOeuf({ cible, espece }: { cible: RefObject<HTMLElement | null>; espece: Espece }) {
  const [pos, setPos] = useState<DOMRect | null>(null);
  const [masquee, setMasquee] = useState(true);

  useEffect(() => {
    setMasquee(sessionStorage.getItem(CLE_PLUS_TARD) === "1");
    const mesurer = () => cible.current && setPos(cible.current.getBoundingClientRect());
    mesurer();
    const t = setInterval(mesurer, 300);
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", mesurer, { passive: true });
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer);
    };
  }, [cible]);

  if (masquee || !pos) return null;
  const largeur = 240;
  const gauche = Math.min(Math.max(pos.left + pos.width / 2 - largeur + 28, 12), window.innerWidth - largeur - 12);
  const pointe = pos.left + pos.width / 2 - gauche;

  return (
    <div role="dialog" aria-label="Ton œuf va éclore" className="pointer-events-none fixed inset-0 z-[80]">
      <div className="pointer-events-auto fixed inset-0 z-[80] bg-black/55" />
      {/* Pastille de l'œuf redessinée au-dessus du voile, cliquable. */}
      <Link
        href="/compagnon"
        aria-label="Voir mon œuf"
        className="px-secoue pointer-events-auto fixed z-[81] flex items-center justify-center rounded-full bg-[#dfe1d7] ring-4 ring-amber-400"
        style={{ left: pos.left, top: pos.top, width: pos.width, height: pos.height }}
      >
        <Pixels rows={spriteOeuf(espece)} className="h-7 w-7" />
      </Link>
      <div className="pop pointer-events-auto fixed z-[81]" style={{ left: gauche, top: pos.bottom + 16, width: largeur }}>
        <div className="relative rounded-[22px] border-[3px] border-neutral-900 bg-white p-4 font-mono text-sm text-neutral-900 shadow-[4px_4px_0_#171717]">
          <span className="absolute -top-[14px] h-0 w-0 -translate-x-1/2 border-x-[12px] border-b-[14px] border-x-transparent border-b-neutral-900" style={{ left: pointe }} />
          <span className="absolute -top-[9px] h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[11px] border-x-transparent border-b-white" style={{ left: pointe }} />
          <p className="font-bold">Crac… crac… 🥚</p>
          <p className="mt-1 text-xs leading-relaxed">Ton œuf est sur le point d&apos;éclore ! Va vite le voir.</p>
          <Link href="/compagnon" className="mt-3 block rounded-lg bg-neutral-900 py-2 text-center text-xs font-bold text-white">
            Voir mon œuf →
          </Link>
          <button
            onClick={() => {
              sessionStorage.setItem(CLE_PLUS_TARD, "1");
              setMasquee(true);
            }}
            className={clsx("mt-2 block w-full text-center text-[11px] text-neutral-500 underline")}
          >
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}

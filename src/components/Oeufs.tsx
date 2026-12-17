"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { ESPECES, PALETTE, spriteOeuf, type Espece } from "@/lib/compagnon";

export function Pixels({ rows, className }: { rows: string[]; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (PALETTE[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PALETTE[c]} /> : null)))}
    </svg>
  );
}

/** Choix de l'œuf (renard, lapin, chat) : on ne voit que le motif de la coquille. */
export function ChoixOeuf({ onChoisir }: { onChoisir: (e: Espece) => void }) {
  const [choix, setChoix] = useState<Espece | null>(null);
  return (
    <div className="w-full rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold">🥚 Choisis ton œuf !</p>
      <p className="mt-0.5 text-xs text-neutral-500">Il éclora sur la page de ton compagnon. Tes graines 🌰 serviront à le décorer.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(Object.keys(ESPECES) as Espece[]).map((e) => (
          <button
            key={e}
            onClick={() => setChoix(e)}
            className={clsx("rounded-xl border-2 bg-[#dfe1d7] p-2", choix === e ? "border-orange-500" : "border-transparent")}
          >
            <Pixels rows={spriteOeuf(e)} className={clsx("mx-auto h-14 w-14", choix === e && "px-secoue")} />
            <span className="mt-1 block text-xs font-semibold text-neutral-700">{ESPECES[e].nom}</span>
          </button>
        ))}
      </div>
      <button
        disabled={!choix}
        onClick={() => choix && onChoisir(choix)}
        className="mt-3 w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
      >
        Choisir cet œuf
      </button>
    </div>
  );
}

/** Éclosion : l'œuf tremble, se fissure, puis le compagnon apparaît. */
export function Eclosion({ espece, onFini }: { espece: Espece; onFini: () => void }) {
  const [phase, setPhase] = useState(0); // 0 tremble, 1 fissure, 2 éclos
  useEffect(() => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setPhase(1), reduit ? 0 : 1600);
    const t2 = setTimeout(() => setPhase(2), reduit ? 0 : 2800);
    const t3 = setTimeout(onFini, reduit ? 300 : 4200);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [onFini]);
  return (
    <div className="relative flex h-48 items-end justify-center overflow-hidden rounded-2xl bg-[#dfe1d7] pb-6">
      <div className="absolute inset-x-0 bottom-0 h-14 bg-[#c4c6ba]" />
      {phase < 2 ? (
        <Pixels rows={spriteOeuf(espece, phase === 1)} className={clsx("relative h-24 w-24", phase === 0 ? "px-secoue" : "px-secoue-fort")} />
      ) : (
        <>
          <div className="px-flash absolute inset-0 bg-white" />
          <Pixels rows={ESPECES[espece].a} className="pop relative h-24 w-24" />
        </>
      )}
    </div>
  );
}

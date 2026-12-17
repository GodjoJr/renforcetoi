"use client";
import { useRef, useState } from "react";
import { Session } from "@/types";
import SessionCard from "./SessionCard";
import { ArrowLeftRight, CalendarClock, MoreHorizontal } from "lucide-react";

const SEUIL = 70; // px à glisser pour déclencher l'action

/**
 * Carte de séance à faire, avec deux gestes :
 *  - glisser vers la gauche → décaler / sauter
 *  - glisser vers la droite → échanger avec une autre séance
 * Le bouton « … » ouvre les mêmes actions sans swipe.
 */
export default function SessionSwipe({
  session,
  onDecaler,
  onEchanger,
}: {
  session: Session;
  onDecaler: () => void;
  onEchanger: () => void;
}) {
  const [dx, setDx] = useState(0);
  const depart = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  const aGlisse = useRef(false);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    depart.current = { x: e.clientX, y: e.clientY, horizontal: null };
    aGlisse.current = false;
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = depart.current;
    if (!d) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (d.horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      d.horizontal = Math.abs(mx) > Math.abs(my);
      if (d.horizontal) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.horizontal) {
      aGlisse.current = true;
      setDx(Math.max(-120, Math.min(120, mx)));
    }
  }

  function onPointerUp() {
    if (dx <= -SEUIL) {
      navigator.vibrate?.(15);
      onDecaler();
    } else if (dx >= SEUIL) {
      navigator.vibrate?.(15);
      onEchanger();
    }
    depart.current = null;
    setDx(0);
  }

  const progres = Math.min(1, Math.abs(dx) / SEUIL);

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div className={`absolute inset-0 flex items-center justify-between rounded-2xl px-5 text-xs font-semibold ${dx > 0 ? "bg-sky-100" : dx < 0 ? "bg-amber-100" : ""}`}>
        <span className="flex items-center gap-1.5 text-sky-700" style={{ opacity: dx > 0 ? progres : 0 }}>
          <ArrowLeftRight size={18} /> Échanger
        </span>
        <span className="flex items-center gap-1.5 text-amber-700" style={{ opacity: dx < 0 ? progres : 0 }}>
          Décaler <CalendarClock size={18} />
        </span>
      </div>
      <div
        className={dx === 0 ? "relative transition-transform duration-200" : "relative"}
        style={{
          transform: `translateX(${dx}px)`,
          touchAction: "pan-y",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          // Un glissement ne doit pas ouvrir la séance.
          if (aGlisse.current) {
            e.preventDefault();
            e.stopPropagation();
            aGlisse.current = false;
          }
        }}
      >
        <div className="rounded-2xl bg-white">
          <SessionCard session={session} />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onDecaler();
          }}
          className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-neutral-500 shadow-sm"
          aria-label="Décaler, sauter ou échanger cette séance"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>
    </div>
  );
}

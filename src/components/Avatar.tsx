import { getAvatar } from "@/lib/avatars";
import { getCadre } from "@/lib/cadres";
import clsx from "clsx";

const TAILLES = {
  xs: { box: 36, texte: "text-lg", deco: 9 },
  sm: { box: 44, texte: "text-xl", deco: 11 },
  md: { box: 56, texte: "text-2xl", deco: 13 },
  lg: { box: 88, texte: "text-4xl", deco: 18 },
};

/** Avatar (emoji sur fond coloré) entouré de son cadre éventuel. */
export default function Avatar({
  avatarId,
  cadreId,
  taille = "md",
  className,
}: {
  avatarId: string | undefined;
  cadreId?: string;
  taille?: keyof typeof TAILLES;
  className?: string;
}) {
  const avatar = getAvatar(avatarId);
  const cadre = getCadre(cadreId);
  const t = TAILLES[taille];
  const epaisseur = cadre.anneau ? Math.round(t.box * 0.08) : 0;
  const decos = cadre.deco
    ? Array.from({ length: cadre.deco.nombre }, (_, i) => {
        const [a0, a1] = cadre.deco!.arc ?? [0, 360];
        // Cercle complet : répartition régulière ; arc partiel : décorations centrées sur l'arc.
        const decalage = a1 - a0 >= 360 ? 0 : 0.5;
        const angle = a0 + ((a1 - a0) * (i + decalage)) / cadre.deco!.nombre;
        const rad = (angle * Math.PI) / 180;
        const r = t.box / 2;
        return { x: r + r * Math.cos(rad), y: r + r * Math.sin(rad), rot: angle + 90 };
      })
    : [];

  return (
    <span className={clsx("relative inline-block shrink-0", className)} style={{ width: t.box, height: t.box }} aria-hidden>
      {cadre.anneau && (
        <span
          className={clsx("absolute inset-0 rounded-full", cadre.brillant && "animate-[spin_6s_linear_infinite]")}
          style={{ background: cadre.anneau }}
        />
      )}
      <span
        className={clsx("absolute flex items-center justify-center rounded-full", t.texte)}
        style={{ inset: epaisseur, background: avatar.fond }}
      >
        {avatar.emoji}
      </span>
      {decos.map((d, i) => (
        <span
          key={i}
          className="pointer-events-none absolute leading-none"
          style={{ left: d.x, top: d.y, fontSize: t.deco, transform: `translate(-50%, -50%) rotate(${cadre.id === "laurier" || cadre.id === "feuilles" ? d.rot : 0}deg)` }}
        >
          {/* L'animation est sur un élément interne pour ne pas écraser la rotation de placement. */}
          <span
            className={clsx("inline-block", cadre.animDeco && `anim-${cadre.animDeco}`)}
            style={{ animationDelay: `${(i * 0.37) % 1.5}s` }}
          >
            {cadre.deco!.emoji}
          </span>
        </span>
      ))}
    </span>
  );
}

import { memo } from "react";
import { CATALOGUE, ESPECES, PALETTE, type Emplacement, type EtatCompagnon, type Humeur } from "@/lib/compagnon";

// Scène du compagnon : un seul SVG, pixels regroupés en bandes (peu de nœuds),
// animations 100 % CSS (images alternées, promenade, saut) : aucun JavaScript
// ne tourne en continu. Coupées si « Réduire les animations » est activé.

const L = 96; // largeur de la scène (pixels)
const H = 56;
const SOL = 38; // début du sol

/** Lignes de pixels → rectangles (une bande par suite de pixels de même couleur). */
function pixels(rows: string[], x0 = 0, y0 = 0) {
  const out: React.ReactElement[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let n = 1;
      while (x + n < row.length && row[x + n] === c) n++;
      if (PALETTE[c]) out.push(<rect key={`${y}-${x}`} x={x0 + x} y={y0 + y} width={n} height={1} fill={PALETTE[c]} />);
      x += n;
    }
  });
  return out;
}

// Décor et mobilier agrandis (pixels × 1,5) ; w et h déjà agrandis.
const ECHELLE = 1.5; // compromis : lisible sans écraser la pièce
const ECHELLE_PERSO = 2; // compagnon agrandi (32 px de haut dans une pièce de 56)
const POSITIONS: Record<Exclude<Emplacement, "tete" | "cou" | "corps">, (w: number, h: number) => [number, number]> = {
  murGauche: () => [5, 6],
  murCentre: (w) => [(L - w) / 2, 4],
  murDroite: (w) => [L - 5 - w, 10],
  solGauche: (_, h) => [3, H - 3 - h],
  solDroite: (w, h) => [L - 3 - w, H - 3 - h],
  tapis: (w, h) => [(L - w) / 2, H - 2 - h],
};

function ScenePixel({ compagnon, humeur = "normal", anime = true, saut = 0, className }: { compagnon: EtatCompagnon; humeur?: Humeur; anime?: boolean; saut?: number; className?: string }) {
  const e = ESPECES[compagnon.espece];
  const imageB = e.a.map((r, i) => (humeur === "fatigue" ? e.dodo[i] : e.b[i]) ?? r);
  const imageA = humeur === "fatigue" ? e.a.map((r, i) => e.dodo[i] ?? r) : e.a;
  const obj = (emp: Emplacement) => CATALOGUE.find((o) => o.id === compagnon.equipes[emp]);

  const vetements = (["corps", "cou", "tete"] as const).map((emp) => {
    const o = obj(emp);
    if (!o) return null;
    const [ax, ay] = e[emp];
    // Les chapeaux se posent au-dessus de l'ancre.
    return <g key={emp}>{pixels(o.sprite, ax, emp === "tete" ? ay - o.sprite.length + 1 : ay)}</g>;
  });

  const decor = (Object.keys(POSITIONS) as (keyof typeof POSITIONS)[]).map((emp) => {
    const o = obj(emp);
    if (!o) return null;
    const w = Math.max(...o.sprite.map((r) => r.length)) * ECHELLE;
    const [x, y] = POSITIONS[emp](w, o.sprite.length * ECHELLE);
    return (
      <g key={emp} transform={`translate(${Math.round(x)} ${Math.round(y)}) scale(${ECHELLE})`}>
        {pixels(o.sprite)}
      </g>
    );
  });

  return (
    <svg viewBox={`0 0 ${L} ${H}`} shapeRendering="crispEdges" className={className} role="img" aria-label={`${compagnon.nom}, ${e.nom.toLowerCase()}`}>
      <rect width={L} height={SOL} fill="#dfe1d7" />
      <rect y={SOL} width={L} height={H - SOL} fill="#c4c6ba" />
      <rect y={SOL} width={L} height={1} fill="#8e8f87" />
      {decor}
      <g className={anime ? (humeur === "fatigue" ? "" : "px-marche") : ""}>
        <g className={anime && humeur === "joyeux" ? "px-saute-auto" : ""}>
          {/* Saut au toucher : seul le compagnon bouge (la clé relance l'animation). */}
          <g key={saut} className={saut ? "px-saut" : ""}>
          <g transform={`translate(${(L - 16 * ECHELLE_PERSO) / 2} ${H - 3 - 16 * ECHELLE_PERSO}) scale(${ECHELLE_PERSO})`}>
            <g className={anime ? "px-image-a" : ""}>{pixels(imageA)}</g>
            {anime && <g className="px-image-b">{pixels(imageB)}</g>}
            {vetements}
            {humeur === "fatigue" && (
              <g className={anime ? "px-zzz" : ""}>
                {pixels(["4444", "..4.", ".4..", "4444"], 15, -6)}
              </g>
            )}
          </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default memo(ScenePixel);

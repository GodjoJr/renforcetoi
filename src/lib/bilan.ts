// Génère une image "story" (1080×1920) récapitulative, dessinée sur un canvas.
export interface Bilan {
  titre: string;
  sousTitre: string;
  lignes: { emoji: string; valeur: string; label: string }[];
  pied: string;
}

export async function dessinerBilan(b: Bilan): Promise<Blob> {
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#5AB8F0");
  g.addColorStop(1, "#6D4AE0");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const font = (size: number, weight = 700) => `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = font(44, 600);
  ctx.fillText("RenforceToi", W / 2, 180);
  ctx.fillStyle = "#fff";
  ctx.font = font(84);
  ctx.fillText(b.titre, W / 2, 330);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = font(44, 500);
  ctx.fillText(b.sousTitre, W / 2, 410);

  const top = 520, h = 230, gap = 40;
  b.lignes.slice(0, 5).forEach((l, i) => {
    const y = top + i * (h + gap);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.roundRect(90, y, W - 180, h, 48);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.font = font(96, 400);
    ctx.fillText(l.emoji, 150, y + 150);
    ctx.fillStyle = "#fff";
    ctx.font = font(88);
    ctx.fillText(l.valeur, 310, y + 120);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = font(40, 500);
    ctx.fillText(l.label, 312, y + 180);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = font(46, 600);
  ctx.fillText(b.pied, W / 2, H - 140);

  return new Promise((res) => c.toBlob((blob) => res(blob!), "image/png"));
}

/**
 * Enregistre l'image dans la galerie.
 * iPhone / Android : ouvre la feuille de partage avec l'image seule (sans
 * texte ni titre, sinon iOS ne propose pas « Enregistrer l'image »), d'où
 * l'option enregistre directement dans Photos / la galerie.
 * Ordinateur ou navigateur sans partage : téléchargement du fichier.
 */
export async function enregistrerImage(blob: Blob, nom: string): Promise<void> {
  const file = new File([blob], nom, { type: blob.type || "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

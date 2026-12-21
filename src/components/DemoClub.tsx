"use client";
import BandeauSeance, { type SeanceDuFil } from "@/components/BandeauSeance";
import type { Membre } from "@/lib/club";

// Exemples simulés pour la visite des nouveautés : une notification, un
// commentaire et un message, sans rien envoyer ni enregistrer.
const LEA: Membre = { id: "demo-lea", prenom: "Léa", avatarId: "chat", cadreId: "argent", niveau: 6, titre: null, titres: [], fictif: true };
const TOM: Membre = { id: "demo-tom", prenom: "Tom", avatarId: "panda", cadreId: "aucun", niveau: 4, titre: null, titres: [], fictif: true };
const il = (min: number) => new Date(Date.now() - min * 60000).toISOString();

export default function DemoClub({ moi }: { moi: Membre }) {
  const membres = [LEA, TOM, moi];
  const seance: SeanceDuFil = {
    id: "demo-lea:s:1",
    membreId: LEA.id,
    quand: il(90),
    emoji: "✅",
    texte: "a terminé sa séance « Force & gainage »",
    commentaire: "Les fentes piquent toujours autant 😅",
    etapes: ["🔥 enchaîne 3 séances d'affilée"],
    seance: {
      duree: 24,
      exercices: [
        { nom: "Fentes avant", detail: "3 × 10 reps" },
        { nom: "Pont fessier", detail: "3 × 12 reps" },
        { nom: "Planche", detail: "3 × 30 s" },
      ],
    },
    reactions: [{ emoji: "💪", qui: ["Tom"], ids: [TOM.id], moi: false }],
    messages: [{ id: "demo-m1", evenement: "demo-lea:s:1", membreId: TOM.id, texte: "Bravo, belle régularité !", quand: il(40) }],
  };
  return (
    <div className="mt-5 space-y-3">
      <p className="text-center text-[11px] font-semibold uppercase tracking-wide text-orange-600">Exemple simulé</p>
      <section data-visite="encart" className="rounded-2xl border border-orange-200 bg-orange-50 p-3">
        <p className="text-sm font-semibold text-orange-900">🔔 Depuis ta dernière visite (2)</p>
        <ul className="mt-1.5 space-y-1 text-xs text-orange-950">
          <li className="truncate">
            <span className="font-semibold">Léa</span> a réagi 👏 à « Force · Semaine 3 »
          </li>
          <li className="truncate">
            <span className="font-semibold">Tom</span> t&apos;a écrit sur « Force · Semaine 3 » : <span className="italic">“Bien joué, on se fait la prochaine ensemble ?”</span>
          </li>
        </ul>
      </section>
      <div data-visite="seance">
        <BandeauSeance
          e={seance}
          membre={(id) => membres.find((m) => m.id === id)}
          moiId={moi.id}
          horsLigne={false}
          nouveau
          onReagir={() => {}}
          onMessage={async () => "Exemple : rien n'est envoyé."}
          onSupprimerMessage={() => {}}
        />
      </div>
    </div>
  );
}

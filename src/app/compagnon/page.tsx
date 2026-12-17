"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChoixOeuf, Eclosion } from "@/components/Oeufs";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import clsx from "clsx";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/lib/store";
import { computeStats, todayISO } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import ScenePixel from "@/components/ScenePixel";
import {
  CATALOGUE,
  CATEGORIES,
  ESPECES,
  PHRASES,
  grainesDepensees,
  grainesGagnees,
  objetsPossedes,
  baseAdoption,
  PRIX_CHANGEMENT,
  humeur as calculerHumeur,
  type EtatCompagnon,
  type Objet,
} from "@/lib/compagnon";

export default function CompagnonPage() {
  const { profile, programs, updateProfile } = useStore(useShallow((s) => ({ profile: s.profile, programs: s.programs, updateProfile: s.updateProfile })));
  const extras = useMemo(() => extrasDepuisCodes(profile.codesActives), [profile.codesActives]);
  const stats = useMemo(() => computeStats(programs, extras), [programs, extras]);
  const c = profile.compagnon;
  const [categorie, setCategorie] = useState(CATEGORIES[0].id);
  const [phrase, setPhrase] = useState("");
  const [saut, setSaut] = useState(0);
  const minuterieBulle = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterieBulle.current), []);
  const [apercu, setApercu] = useState<Objet | null>(null);

  const solde = grainesGagnees(stats) - (c?.base ?? 0) + extras.graines - grainesDepensees(c);
  const [changement, setChangement] = useState(false);
  useEffect(() => {
    if (c && c.base === undefined && (c.possedes.length === 0 && !c.changements)) maj({ base: baseAdoption(grainesGagnees(stats)) });
  }, [c, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = calculerHumeur(programs, todayISO());
  const maj = (patch: Partial<EtatCompagnon>) => c && updateProfile({ compagnon: { ...c, ...patch } });

  const [nom, setNom] = useState(c?.changements ? c.nom : "");
  const [eclosionVue, setEclosionVue] = useState(false);
  const finEclosion = useCallback(() => setEclosionVue(true), []);

  // Pas encore de compagnon : débloqué à la fin de la première séance.
  if (!c || !c.eclos)
    return (
      <main className="px-4 pb-28 pt-6">
        <Link href="/profil" className="mb-4 flex items-center gap-1 text-sm text-neutral-500">
          <ChevronLeft size={16} /> Profil
        </Link>
        <h1 className="mb-4 text-xl font-bold">Mon compagnon</h1>
        {stats.total === 0 && !c ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500 shadow-sm">🥚 Termine ta première séance pour recevoir un œuf !</p>
        ) : !c ? (
          <ChoixOeuf
            onChoisir={(espece) =>
              updateProfile({ compagnon: { espece, nom: ESPECES[espece].nom, possedes: [], equipes: {}, eclos: false, base: baseAdoption(grainesGagnees(stats)) } })
            }
          />
        ) : (
          <>
            <Eclosion espece={c.espece} onFini={finEclosion} />
            {eclosionVue && (
              <form
                className="apparait mt-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  maj({ nom: nom.trim() || ESPECES[c.espece].nom, eclos: true });
                }}
              >
                <p className="text-center text-sm font-semibold">C&apos;est un {ESPECES[c.espece].nom.toLowerCase()} ! Comment l&apos;appelles-tu ?</p>
                <input
                  autoFocus
                  value={nom}
                  maxLength={16}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder={ESPECES[c.espece].nom}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-center text-sm"
                />
                <button className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white">C&apos;est parti !</button>
              </form>
            )}
          </>
        )}
      </main>
    );

  // Aperçu : l'objet est porté le temps de l'essai, sans être acheté.
  const affiche: EtatCompagnon = apercu ? { ...c, equipes: { ...c.equipes, [apercu.emplacement]: apercu.id } } : c;
  const possedes = objetsPossedes(c, extras.objets);
  // Les exclusifs (codes secrets) n'apparaissent qu'une fois obtenus.
  const objets = CATALOGUE.filter((o) => CATEGORIES.find((k) => k.id === categorie)!.emplacements.includes(o.emplacement) && (!o.cache || possedes.has(o.id)));

  function acheter(o: Objet) {
    if (!c || solde < o.prix || possedes.has(o.id)) return;
    maj({ possedes: [...c.possedes, o.id], equipes: { ...c.equipes, [o.emplacement]: o.id } });
    setApercu(null);
  }
  function basculer(o: Objet) {
    if (!c) return;
    const equipe = c.equipes[o.emplacement] === o.id;
    maj({ equipes: { ...c.equipes, [o.emplacement]: equipe ? undefined : o.id } });
  }

  return (
    <main className="px-4 pb-28 pt-6">
      <Link href="/profil" className="mb-3 flex items-center gap-1 text-sm text-neutral-500">
        <ChevronLeft size={16} /> Profil
      </Link>
      <div className="mb-3 flex items-baseline justify-between">
        <h1 className="text-xl font-bold">{c.nom}</h1>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">🌰 {solde}</span>
      </div>

      <button
        onClick={() => {
          setSaut((n) => n + 1);
          const liste = PHRASES[h];
          setPhrase(liste[Math.floor(Math.random() * liste.length)]);
          // La bulle disparaît seule après 2,5 s (un nouveau toucher relance le délai).
          clearTimeout(minuterieBulle.current);
          minuterieBulle.current = setTimeout(() => setPhrase(""), 2500);
        }}
        className="relative block w-full overflow-hidden rounded-2xl"
        aria-label={`Toucher ${c.nom}`}
      >
        <ScenePixel compagnon={affiche} humeur={h} saut={saut} className="block w-full" />
        {phrase && (
          <span key={phrase} className="apparait pointer-events-none absolute bottom-[62%] left-1/2 max-w-[80%] -translate-x-1/2 rounded-lg bg-white/95 px-2 py-0.5 font-mono text-[11px] text-neutral-800 shadow">
            {phrase}
          </span>
        )}
      </button>
      <p className="mt-2 text-center text-xs text-neutral-400">
        {h === "joyeux" ? "Ravi de ta séance du jour !" : h === "fatigue" ? "Un peu endormi… une séance le réveillera." : "Touche-le pour lui parler."}
      </p>

      <div className="mt-5 flex rounded-full bg-neutral-100 p-1">
        {CATEGORIES.map((k) => (
          <button
            key={k.id}
            onClick={() => {
              setCategorie(k.id);
              setApercu(null);
            }}
            className={clsx("flex-1 rounded-full py-1.5 text-xs font-semibold", categorie === k.id ? "bg-white shadow-sm" : "text-neutral-500")}
          >
            {k.nom}
          </button>
        ))}
      </div>

      <ul className="mt-3 space-y-2">
        {objets.map((o) => {
          const possede = possedes.has(o.id);
          const equipe = c.equipes[o.emplacement] === o.id;
          return (
            <li key={o.id} className={clsx("flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm", apercu?.id === o.id && "ring-2 ring-orange-300")}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{o.nom}</p>
                <p className="text-xs text-neutral-400">
                  {o.cache && "✨ Exclusif · "}
                  {possede ? (equipe ? "Porté" : "Dans ton inventaire") : `🌰 ${o.prix}`}
                </p>
              </div>
              {possede ? (
                <button onClick={() => basculer(o)} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600">
                  {equipe ? "Retirer" : "Mettre"}
                </button>
              ) : (
                <>
                  <button onClick={() => setApercu(apercu?.id === o.id ? null : o)} className="rounded-lg px-2 py-1.5 text-xs text-neutral-500">
                    {apercu?.id === o.id ? "Fin" : "Essayer"}
                  </button>
                  <button
                    onClick={() => acheter(o)}
                    disabled={solde < o.prix}
                    className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Acheter
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-8 rounded-2xl bg-white p-4 shadow-sm">
        {changement ? (
          <>
            <ChoixOeuf
              onChoisir={(espece) => {
                if (solde < PRIX_CHANGEMENT) return;
                // Nouvel œuf : il éclot à nouveau ; objets, nom et graines restantes conservés.
                maj({ espece, eclos: false, changements: (c.changements ?? 0) + 1 });
                setChangement(false);
              }}
            />
            <button onClick={() => setChangement(false)} className="mt-2 w-full text-xs text-neutral-500">
              Annuler
            </button>
          </>
        ) : (
          <button
            onClick={() => setChangement(true)}
            disabled={solde < PRIX_CHANGEMENT}
            className="w-full text-sm font-medium text-neutral-600 disabled:opacity-40"
          >
            🥚 Changer de compagnon · 🌰 {PRIX_CHANGEMENT}
          </button>
        )}
        <p className="mt-1 text-center text-[11px] text-neutral-400">Tes objets et ton inventaire sont conservés.</p>
      </div>

      <p className="mt-6 text-center text-[11px] text-neutral-400">
        Graines : 12 par séance, 5 par défi réussi, 25 par médaille du mois, 15 par jalon.
      </p>
    </main>
  );
}

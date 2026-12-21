import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const metadata = { title: "Mentions légales · RenforceToi" };

// Informations de l'éditeur (obligation légale, loi n° 2004-575 du 21 juin 2004, art. 6).
const EDITEUR = { nom: "Sébastien HOUSSEIN", contact: "housseinseb@icloud.com" };

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      <h2 className="mb-1.5 text-sm font-semibold text-neutral-800">{titre}</h2>
      <div className="space-y-1.5 text-sm leading-relaxed text-neutral-600">{children}</div>
    </section>
  );
}

export default function MentionsLegalesPage() {
  return (
    <main className="px-4 pb-28 pt-6">
      <Link href="/profil" className="mb-4 flex items-center gap-1 text-sm text-neutral-500">
        <ChevronLeft size={16} /> Retour
      </Link>
      <h1 className="mb-5 text-xl font-bold">Mentions légales et confidentialité</h1>

      <Bloc titre="Éditeur">
        <p>
          RenforceToi est une application privée et non commerciale, éditée par {EDITEUR.nom}, à titre personnel.
        </p>
        <p>Contact : {EDITEUR.contact}, ou le bouton « Signaler un problème » du Profil.</p>
        <p>Directeur de la publication : {EDITEUR.nom}.</p>
      </Bloc>

      <Bloc titre="Hébergement">
        <p>
          Application : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (vercel.com). Les pages et le serveur peuvent être exécutés
          aux États-Unis.
        </p>
        <p>Données et comptes : Supabase Inc. (supabase.com).</p>
        <p>
          Ces transferts hors de l&apos;Union européenne sont encadrés par le cadre de protection des données UE–États-Unis (Data Privacy Framework) et les
          clauses contractuelles types de la Commission européenne, prévues par ces prestataires.
        </p>
      </Bloc>

      <Bloc titre="Données personnelles (RGPD)">
        <p>Responsable du traitement : {EDITEUR.nom} ({EDITEUR.contact}).</p>
        <p className="font-medium text-neutral-700">Données traitées et finalités :</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Compte : email, prénom, mot de passe (chiffré par Supabase), pour te connecter et sécuriser l&apos;accès.</li>
          <li>Entraînement : programmes, séances, réglages, compagnon, pour faire fonctionner l&apos;application et la synchroniser entre tes appareils.</li>
          <li>
            Ressentis (sommeil, fatigue, courbatures, douleur) : <strong>données de santé</strong>, enregistrées uniquement avec ton accord explicite, pour
            adapter tes séances. Sans accord, ils servent à adapter la séance du jour mais ne sont pas conservés.
          </li>
          <li>Club : prénom, avatar, niveau, séances terminées (avec leurs exercices), commentaires, réactions et messages, visibles uniquement par tes amis. Tu peux supprimer tes messages à tout moment ; ils sont effacés avec ton compte.</li>
          <li>Notifications (si tu les actives) : adresse d&apos;abonnement de l&apos;appareil, heure et fuseau horaire.</li>
          <li>Signalements et erreurs techniques : message, page, type d&apos;appareil et version de l&apos;app, pour corriger les problèmes.</li>
          <li>Sécurité : adresse IP en cas d&apos;échec d&apos;inscription, pour limiter les tentatives abusives.</li>
        </ul>
        <p>
          Bases légales : exécution du service que tu as demandé (compte, entraînement, Club, notifications), ton consentement explicite (données de santé),
          et l&apos;intérêt légitime de sécuriser et corriger l&apos;application (adresses IP, erreurs, signalements).
        </p>
        <p className="font-medium text-neutral-700">Durées de conservation :</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>compte et données d&apos;entraînement : tant que le compte existe, effacés à sa suppression ;</li>
          <li>ressentis : jusqu&apos;au retrait de ton accord (effacés immédiatement) ou la suppression du compte ;</li>
          <li>signalements et erreurs : 90 jours ;</li>
          <li>adresses IP des tentatives d&apos;inscription : 24 heures.</li>
        </ul>
        <p>Aucune donnée n&apos;est vendue, ni utilisée à des fins publicitaires ou de profilage.</p>
        <p>
          Tes droits : accès, rectification, effacement, limitation, opposition et portabilité. Depuis le Profil, tu peux télécharger toutes tes données,
          retirer ton accord pour les ressentis et supprimer ton compte. Pour le reste, écris à {EDITEUR.contact}. Tu peux aussi saisir la CNIL (cnil.fr).
        </p>
        <p>
          Mineurs : avant 15 ans, l&apos;inscription nécessite l&apos;accord d&apos;un parent ou du représentant légal.
        </p>
      </Bloc>

      <Bloc titre="Cookies et stockage local">
        <p>
          Seuls des cookies nécessaires à la connexion et le stockage local de l&apos;appareil (pour l&apos;utilisation hors ligne) sont utilisés. Aucun cookie
          publicitaire ni de mesure d&apos;audience.
        </p>
      </Bloc>

      <Bloc titre="Santé">
        <p>
          Les séances proposées sont indicatives et ne remplacent pas l&apos;avis d&apos;un professionnel de santé. En cas de douleur ou de doute, arrête
          l&apos;exercice et consulte un médecin.
        </p>
      </Bloc>

      <Bloc titre="Propriété intellectuelle">
        <p>Le contenu de l&apos;application (textes, illustrations pixel, code) est la propriété de son éditeur, sauf mention contraire.</p>
      </Bloc>
    </main>
  );
}

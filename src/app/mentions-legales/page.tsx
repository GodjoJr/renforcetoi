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
        <p>Application : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (vercel.com).</p>
        <p>Données et comptes : Supabase Inc. (supabase.com).</p>
      </Bloc>

      <Bloc titre="Données personnelles (RGPD)">
        <p>
          Données traitées : adresse email et prénom (compte), programmes et séances d&apos;entraînement, ressentis et commentaires, réglages du profil, et,
          si tu les actives, l&apos;abonnement aux notifications.
        </p>
        <p>
          Finalité : faire fonctionner l&apos;application (suivi des séances, synchronisation entre tes appareils, rappels, Club entre amis). Base légale :
          exécution du service que tu as demandé. Aucune donnée n&apos;est vendue, ni utilisée à des fins publicitaires.
        </p>
        <p>
          Partage : dans le Club, seuls tes amis voient ton prénom, ton avatar, ton niveau, tes séances terminées et leurs commentaires. Les données sont
          hébergées par les prestataires ci-dessus.
        </p>
        <p>
          Conservation : tant que ton compte existe. À sa suppression, tes données serveur sont effacées ; les données enregistrées sur ton appareil le
          sont en te déconnectant ou en effaçant les données du site.
        </p>
        <p>
          Tes droits : accès, rectification, effacement, portabilité, opposition. Pour les exercer, écris à {EDITEUR.contact}. Tu peux aussi saisir la CNIL
          (cnil.fr).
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

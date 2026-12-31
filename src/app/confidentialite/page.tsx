import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Politique de confidentialité" };

/** Update this date whenever the policy changes. */
const LAST_UPDATED = "30 décembre 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-3 text-[15px] leading-relaxed text-ink-soft">
      <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
      {children}
    </Card>
  );
}

const list = "list-disc space-y-1.5 pl-5";

export default function PrivacyPage() {
  // Optional, server side: no address is written in the code.
  const contactEmail = process.env.CONTACT_EMAIL?.trim();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Version bêta" title="Politique de confidentialité">
        Daily Lingua est en bêta privée. Voici, simplement, ce que l’app fait de tes données. Dernière mise à jour :{" "}
        {LAST_UPDATED}.
      </PageHeader>

      <Section title="Qui est responsable ?">
        <p>
          Le responsable du traitement est l’éditeur de Daily Lingua.{" "}
          {contactEmail ? (
            <>
              Pour toute question ou demande, écris à{" "}
              <a href={`mailto:${contactEmail}`} className="font-semibold text-ink underline">
                {contactEmail}
              </a>
              , ou utilise la page « Envoyer un retour » de l’app.
            </>
          ) : (
            <>Pour toute question ou demande, utilise la page « Envoyer un retour » de l’app.</>
          )}
        </p>
      </Section>

      <Section title="Les données que nous collectons">
        <ul className={list}>
          <li>Ton adresse e-mail et ton mot de passe (géré par Supabase Auth, qui ne le stocke que haché).</li>
          <li>
            Tes préférences : langues, niveaux, objectifs, centres d’intérêt, sujet choisi chaque semaine, temps quotidien, fuseau horaire et
            heure de la quête.
          </li>
          <li>Tes quêtes, ta progression et tes réponses aux quiz.</li>
          <li>Les textes que tu écris pour les productions écrites, leurs corrections et les cartes d’erreurs à revoir.</li>
          <li>Ton vocabulaire, tes listes de mots et tes révisions.</li>
          <li>Tes leçons sur mesure : le sujet que tu choisis, la leçon écrite et l’avis que tu y donnes.</li>
          <li>
            Tes passions : ce que tu écris sur ton étagère, les idées de leçons qui en sont tirées, le nombre de demandes d’idées et
            ton choix « Encore comme ça » ou « Pas pour moi ». N’y écris rien d’intime : ce n’est pas nécessaire.
          </li>
          <li>Les retours que tu envoies depuis l’app.</li>
          <li>
            Si tu actives les rappels : leurs heures, le jour du dernier envoi et, pour chaque appareil, l’adresse et
            les clés de notification créées par ton navigateur. L’adresse et les clés sont effacées quand tu désactives les notifications sur cet appareil.
          </li>
        </ul>
        <p>
          Il n’y a ni publicité, ni traceur, ni outil de mesure d’audience, et tes données ne sont jamais revendues.
          Le seul cookie est celui de ta session de connexion : il est strictement nécessaire au fonctionnement du
          service, c’est pourquoi aucun bandeau de consentement n’est affiché.
        </p>
      </Section>

      <Section title="L’essai sans compte">
        <p>
          Si tu choisis « Essayer sans compte », aucune adresse e-mail n’est demandée : un compte d’essai est créé et
          ses données sont liées au cookie de session de ce navigateur. Si tu te déconnectes ou si tu effaces tes
          cookies, tu ne peux plus le retrouver et ses données sont perdues. Un compte d’essai inactif est supprimé
          automatiquement au bout de 30 jours. Si tu le transformes en compte complet, tout est conservé.
        </p>
      </Section>

      <Section title="Pourquoi, et sur quelle base légale ?">
        <p>
          Tes données servent uniquement à fournir le service : te connecter, choisir les contenus de ta quête,
          suivre ta progression et gérer ton vocabulaire. La base légale est l’exécution du contrat (RGPD, art. 6.1.b).
        </p>
      </Section>

      <Section title="Qui traite tes données ?">
        <ul className={list}>
          <li>
            <strong>Supabase</strong> : base de données et authentification.
          </li>
          <li>
            <strong>Vercel</strong> : hébergement de l’application.
          </li>
          <li>
            <strong>Anthropic</strong> : rédaction des exercices de la quête, correction de tes textes et traduction des
            mots que tu importes ou que tu touches dans une quête ou une leçon. Pour les
            exercices, le modèle reçoit le titre, l’accroche, le média, le type, le niveau habituel et la durée des
            contenus proposés, ainsi que ton niveau, ton niveau visé, ton objectif libre s’il est renseigné, tes
            centres d’intérêt, le temps prévu et la date. Pour la correction, il reçoit le texte que tu as écrit, la
            consigne, la langue, ton niveau, ton niveau visé et ton objectif. Pour le bilan complet, qui est facultatif, il
            reçoit tes réponses aux questions et le texte que tu écris, avec les questions, les réponses attendues, la
            consigne, la langue et le niveau du bilan, de la même façon que pour les productions écrites. Pour la traduction, il reçoit les mots
            que tu demandes à traduire automatiquement (sans leur exemple ni le reste de ton vocabulaire) et leur
            langue, et seulement si ton compte est complet. Quand tu touches un mot dans un texte, il reçoit ce mot,
            la phrase où il se trouve et la langue, aux mêmes conditions. Pour une leçon sur mesure, il reçoit le sujet que tu
            écris, la langue et ton niveau, mais pas l’avis que tu donnes à la fin. Pour les idées
            de leçons, il reçoit tes passions, les sujets de tes dernières leçons et ton choix à la fin de chacune, la langue et
            ton niveau. Il ne reçoit jamais ton adresse e-mail, ni le reste de
            ton vocabulaire, ni tes réponses aux quiz des quêtes. Anthropic n’utilise pas les données reçues par son API pour
            entraîner ses modèles.
          </li>
          <li>
            <strong>AssemblyAI</strong> : transcription de tes enregistrements pour la production orale, seulement si tu
            as donné ton accord (retirable dans les préférences). L’enregistrement est envoyé à son service européen
            (api.eu.assemblyai.com, données traitées dans l’Union européenne), avec la langue étudiée ; l’enregistrement
            et la transcription y sont supprimés dès que le texte est lu (si la transcription échoue avant d’avoir
            commencé, l’enregistrement y est effacé au bout de la durée de conservation la plus courte du service). Daily Lingua ne garde jamais le son : seul le
            texte transcrit est enregistré, comme ta production, puis envoyé à la correction comme un texte écrit.
            L’application note aussi, pour limiter le nombre d’enregistrements par jour, le jour et la durée de chacun.
          </li>
          <li>
            <strong>Microsoft (Azure Speech)</strong> : lecture à voix haute. Quand tu touches « Écouter » sur un mot de
            ton vocabulaire ou de l’alphabet, sur la version corrigée d’un de tes textes ou sur un chapitre de leçon, le texte à lire et sa langue sont
            envoyés par notre serveur, sans ton nom, ton adresse e-mail, ton adresse IP ni ton compte. La version corrigée reprend ce
            que tu as écrit ou dit : si tu y as mis des informations personnelles, elles en font partie. Les mots à reconnaître à
            l’oreille dans le test de l’alphabet passent aussi par ce service. Rien n’est envoyé tant que tu ne demandes pas
            une lecture.
          </li>
          <li>
            <strong>Google (YouTube)</strong> : le lecteur vidéo n’est chargé que lorsque tu touches « lecture »
            (ou « Écouter », pour l’épreuve de compréhension orale du bilan, quand elle porte sur un extrait de
            vidéo), depuis youtube-nocookie.com. À partir de là, Google reçoit ton adresse IP et les données de lecture, selon
            ses propres règles ; rien ne lui est envoyé avant (pas de miniature, pas de cookie). Pour une leçon sur mesure, notre
            serveur lui envoie une recherche tirée de ton sujet, sans rien qui t’identifie.
          </li>
          <li>
            <strong>Wikimedia (Wikipédia)</strong> : sources et images des leçons sur mesure. Notre serveur lui envoie des
            recherches tirées de ton sujet ou de tes idées de leçons, sans rien qui t’identifie. Quand tu lis une leçon, ses images viennent directement de
            Wikimedia, qui reçoit alors ton adresse IP.
          </li>
          <li>
            <strong>Apple (annuaire de podcasts)</strong> : pour une leçon sur mesure, notre serveur lui envoie des recherches
            tirées de ton sujet, sans rien qui t’identifie.
          </li>
          <li>
            <strong>Éditeurs de podcasts et leurs hébergeurs</strong> : le son d’un épisode n’est chargé que lorsque tu
            touches « Écouter ici », directement depuis le serveur de l’éditeur ou de son hébergeur de podcast. Il
            reçoit alors ton adresse IP et les données de lecture, selon ses propres règles ; rien ne lui est envoyé
            avant, et l’application ne copie jamais le fichier audio.
          </li>
          <li>
            <strong>Le service de notifications de ton navigateur</strong> (Apple, Google, Mozilla ou Microsoft) : si tu
            actives les rappels, il achemine les notifications jusqu’à ton appareil. Leur contenu (au plus, le nom d’une langue
            que tu étudies) est chiffré.
          </li>
          <li>
            <strong>Le service d’envoi d’e-mails</strong> configuré dans Supabase, pour les messages de confirmation et
            de réinitialisation du mot de passe.
          </li>
        </ul>
        <p>
          Certains de ces prestataires peuvent traiter des données en dehors de l’Union européenne. Les transferts sont
          alors encadrés par les clauses contractuelles types de la Commission européenne.
        </p>
      </Section>

      <Section title="Combien de temps ?">
        <p>
          Tes données sont conservées tant que ton compte existe. Tu peux les supprimer à tout moment, immédiatement et
          définitivement, depuis{" "}
          <Link href="/preferences" className="font-semibold text-ink underline">
            Préférences
          </Link>{" "}
          → « Supprimer mon compte » : toutes tes données personnelles sont effacées, y compris les retours que tu as
          envoyés.
        </p>
      </Section>

      <Section title="Tes droits">
        <p>
          Tu disposes des droits d’accès, de rectification, d’effacement, de portabilité et d’opposition sur tes
          données. Tu peux modifier tes préférences et supprimer ton compte toi-même dans l’app ; pour les autres
          demandes, contacte-nous comme indiqué plus haut. Si tu estimes que tes droits ne sont pas respectés, tu peux
          adresser une réclamation à la CNIL (
          <a href="https://www.cnil.fr" className="font-semibold text-ink underline" rel="noreferrer">
            cnil.fr
          </a>
          ).
        </p>
      </Section>

      <Section title="Les contenus des médias">
        <p>
          Les articles, podcasts et vidéos appartiennent à leurs éditeurs. L’app n’affiche que le titre, l’accroche et
          un lien vers l’éditeur : le contenu lui-même se lit ou s’écoute sur son site.
        </p>
      </Section>

      <Section title="Données utilisées">
        <p>
          Pour repérer les contenus dont le vocabulaire est le plus courant, l’app s’appuie sur des listes de mots
          classés par fréquence, tirées de{" "}
          <a
            href="https://github.com/rspeer/wordfreq"
            className="font-semibold text-ink underline"
            rel="noreferrer"
          >
            wordfreq
          </a>{" "}
          (Robyn Speer). Ces données viennent de plusieurs sources : Wikipédia, les sous-titres d’OpenSubtitles et les
          listes SUBTLEX (Marc Brysbaert et ses collègues), Google Books Ngrams, des corpus de presse et de pages web,
          ainsi que des statistiques de réseaux sociaux. Aucun texte de ces sources n’est republié.
        </p>
        <p>
          Les listes que nous en tirons (les 5 000 mots les plus fréquents de chaque langue) sont publiées sous licence{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr"
            className="font-semibold text-ink underline"
            rel="noreferrer"
          >
            CC BY-SA 4.0
          </a>
          , avec leurs attributions complètes :{" "}
          <a
            href="https://github.com/SDMM27/DailyLingua/tree/main/src/lib/frequency/data"
            className="font-semibold text-ink underline"
            rel="noreferrer"
          >
            voir les listes
          </a>
          . Elles n’utilisent aucune donnée personnelle.
        </p>
        <p>
          L’accent tonique des mots russes et ukrainiens est vérifié dans des dictionnaires tirés d’
          <a href="https://en.openrussian.org" className="font-semibold text-ink underline" rel="noreferrer">
            OpenRussian
          </a>{" "}
          et de{" "}
          <a href="https://en.wiktionary.org" className="font-semibold text-ink underline" rel="noreferrer">
            Wiktionary
          </a>
          , publiés eux aussi sous licence CC BY-SA 4.0 :{" "}
          <a href="https://github.com/SDMM27/DailyLingua/tree/main/src/lib/stress/data" className="font-semibold text-ink underline" rel="noreferrer">
            voir les dictionnaires
          </a>
          .
        </p>
      </Section>

      <p className="px-1 pb-2 text-[13px] text-muted">
        <Link href="/" className="underline">
          Retour à l’accueil
        </Link>
      </p>
    </div>
  );
}

# MON PROF — MVP v0.1

Première base fonctionnelle de MON PROF : PWA responsive, navigation, diagnostic pédagogique court, tuteur de démonstration et suivi local.

## Prérequis
- Node.js 20.9 ou supérieur
- npm

## Installation
```bash
npm install
npm run dev
```
Copier `.env.example` en `.env.local` et y mettre la clé DeepSeek (`DEEPSEEK_API_KEY`), puis ouvrir http://localhost:3000.
La clé reste côté serveur : le navigateur n'appelle que `/api/tuteur`.

### Code d'accès (version bêta)
Tant qu'il n'y a pas de comptes, le tuteur demande un code d'accès pour protéger le crédit IA.
Les codes valides sont dans `MONPROF_CODES_ACCES` (séparés par des virgules ; majuscules et espaces ignorés).
En production, sans cette variable, le tuteur est fermé ; en local, il reste ouvert.
Pour retirer l'accès à quelqu'un : enlever son code de la variable sur Vercel, puis relancer la mise en ligne.

## Fonctionnalités présentes
- Tableau de bord apprenant
- Matières de démonstration
- Diagnostic à choix multiples (3 questions)
- Tuteur écrit branché sur DeepSeek via la route serveur `/api/tuteur` (réponse affichée au fil de l'eau).
  Son comportement vient de `../PROMPT.md`, le même que l'agent Python : `npm run dev`/`build` le recopient
  dans `lib/prompt.generated.ts` (fichier à ne pas modifier à la main).
- Progression enregistrée dans le navigateur (localStorage)
- Manifest PWA et service worker minimal
- Interface responsive ordinateur / téléphone

## Limites connues — prototype
Cette livraison est un prototype frontend. Elle ne contient pas encore :
- authentification réelle ni gestion de comptes multi-utilisateurs ;
- base de données serveur ;
- mémoire de l'élève côté serveur (l'historique reste dans le navigateur) ;
- limitation de débit partagée (l'actuelle est en mémoire, 20 messages/minute par adresse IP) ;
- contenus officiels du programme ivoirien importés et validés ;
- paiement et quotas Freemium côté serveur ;
- espace parent ;
- tests automatisés ni audit de sécurité.

Ne pas utiliser avec de vraies données personnelles d'élèves avant l'implémentation du backend, des contrôles d'accès et des protections adaptées aux mineurs.

## Architecture cible
Le frontend Next.js devra communiquer avec un backend sécurisé (FastAPI ou API routes selon arbitrage), PostgreSQL et un module AI Provider isolant le fournisseur LLM. Les clés API doivent rester côté serveur.

## Prochaines étapes techniques
1. Créer le backend et le schéma PostgreSQL.
2. Ajouter l'authentification et les rôles.
3. Construire la bibliothèque pédagogique versionnée et validée.
4. ~~Remplacer le tuteur de démonstration par le moteur IA.~~ Fait (DeepSeek, `/api/tuteur`).
5. Développer le moteur de maîtrise et la persistance des évaluations.
6. Appliquer les quotas Freemium côté serveur.
7. Ajouter tests, supervision, sauvegardes et revue sécurité.

## Programme officiel (DPFC)

`lib/programme.json` contient les titres des leçons, et le mois prévu, du CP1 à la Terminale pour les mathématiques, le français, les sciences (SVT et physique-chimie) et l'anglais. Ils ont été extraits le 10/12/2026 des documents publiés par la DPFC (https://dpfc-ci.net) : progressions annuelles 2026-2027 du secondaire et programmes éducatifs du primaire.

- Seuls les titres et les mois sont repris, comme repères pour le tuteur. Les PDF ne sont pas redistribués.
- Le tuteur reçoit la liste de la classe (et de la série au lycée), la leçon choisie par l'élève et les leçons prévues ce mois-ci (`lib/programme.ts`, `blocProgramme` dans `lib/tuteur.ts`).
- Données incomplètes : pas de sciences en CP1, CP2 et CE2 ; au primaire, pas de mois (programme, pas progression). À mettre à jour à chaque nouvelle progression annuelle.

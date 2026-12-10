// Diagnostic de départ : 5 questions par matière, adaptées au cycle de l'élève.
import { PLUS } from './diagnostic-plus';
// Chaque question est rattachée à une notion : les notions manquées sont transmises au tuteur.

export type QuestionDiag = { q: string; a: string[]; correct: number; explain: string; notion: string };
export type Cycle = 'debut' | 'milieu' | 'college' | 'lycee';
export type ResultatDiag = { score: number; aRevoir: string[]; classe: string; date: string };

export const MATIERES_DIAG = ['Mathématiques', 'Français', 'Sciences', 'Anglais'] as const;

export function cyclePour(classe: string): Cycle {
  if (['CP1', 'CP2', 'CE1'].includes(classe)) return 'debut';
  if (['CE2', 'CM1', 'CM2'].includes(classe)) return 'milieu';
  if (['6e', '5e', '4e', '3e'].includes(classe)) return 'college';
  return 'lycee';
}
export const NOM_CYCLE: Record<Cycle, string> = { debut: 'CP1 – CE1', milieu: 'CE2 – CM2', college: 'collège', lycee: 'lycée' };

const Q = (q: string, a: string[], correct: number, notion: string, explain: string): QuestionDiag => ({ q, a, correct, notion, explain });

const ANGLAIS_DEBUTANT = [
  Q('« Good morning » veut dire…', ['Bonne nuit', 'Bonjour', 'Au revoir'], 1, 'Les salutations', '« Good morning » se dit le matin pour dire bonjour.'),
  Q('Comment dit-on « chat » en anglais ?', ['dog', 'cat', 'cow'], 1, 'Le vocabulaire des animaux', 'Chat se dit « cat » ; « dog » est le chien et « cow » la vache.'),
  Q('Complète : « I ___ a student. »', ['am', 'is', 'are'], 0, 'Le verbe « to be »', 'Avec « I », le verbe « to be » devient « am » : I am.'),
  Q('Le nombre « three », c’est…', ['3', '13', '30'], 0, 'Les nombres', 'Three = 3. Thirteen = 13 et thirty = 30.'),
  Q('On te demande « What is your name? ». Tu réponds :', ['I am fine.', 'My name is Awa.', 'I am ten.'], 1, 'Se présenter', 'La question demande ton nom : « My name is… ».'),
];

const BANQUE: Record<string, Record<Cycle, QuestionDiag[]>> = {
  'Mathématiques': {
    debut: [
      Q('Combien font 7 + 5 ?', ['11', '12', '13'], 1, 'L’addition', '7 + 3 = 10, puis encore 2 : 12.'),
      Q('Quel nombre vient juste après 49 ?', ['48', '50', '59'], 1, 'Les nombres jusqu’à 100', 'Après 49 vient 50 : on change de dizaine.'),
      Q('Combien font 15 − 6 ?', ['9', '11', '8'], 0, 'La soustraction', '15 − 5 = 10, puis encore 1 de moins : 9.'),
      Q('Awa a 3 sachets de 4 bonbons. Combien de bonbons en tout ?', ['7', '12', '34'], 1, 'La multiplication', '3 fois 4 bonbons : 4 + 4 + 4 = 12.'),
      Q('Quelle figure a 3 côtés ?', ['Le carré', 'Le triangle', 'Le rectangle'], 1, 'Les figures planes', 'Le triangle a 3 côtés ; le carré et le rectangle en ont 4.'),
    ],
    milieu: [
      Q('Combien font 348 + 275 ?', ['513', '623', '613'], 1, 'L’addition posée', '8 + 5 = 13 (je retiens 1), 4 + 7 + 1 = 12 (je retiens 1), 3 + 2 + 1 = 6 : 623.'),
      Q('Combien font 7 × 8 ?', ['54', '56', '64'], 1, 'Les tables de multiplication', '7 × 8 = 56.'),
      Q('Quelle fraction est la plus grande ?', ['1/4', '1/2', '1/3'], 1, 'Les fractions', 'Plus on partage en parts nombreuses, plus chaque part est petite : la moitié est la plus grande.'),
      Q('Un cahier coûte 250 F CFA. Combien coûtent 4 cahiers ?', ['1 000 F CFA', '900 F CFA', '1 250 F CFA'], 0, 'La proportionnalité et la monnaie', '4 × 250 = 1 000 F CFA.'),
      Q('Quel est le périmètre d’un carré de 5 cm de côté ?', ['10 cm', '20 cm', '25 cm'], 1, 'Le périmètre', 'Un carré a 4 côtés égaux : 4 × 5 = 20 cm. (25 cm² serait son aire.)'),
    ],
    college: [
      Q('Combien font 3/4 + 1/4 ?', ['1/2', '1', '4/8'], 1, 'Les fractions', 'Même dénominateur : on additionne les numérateurs. 3/4 + 1/4 = 4/4 = 1.'),
      Q('Résous : 2x + 5 = 13.', ['x = 4', 'x = 9', 'x = 6'], 0, 'Les équations', 'On enlève 5 des deux côtés : 2x = 8, puis on divise par 2 : x = 4.'),
      Q('Quelle est l’aire d’un rectangle de 6 cm sur 3 cm ?', ['9 cm²', '18 cm²', '18 cm'], 1, 'Les aires', 'Aire = longueur × largeur = 6 × 3 = 18 cm².'),
      Q('Combien font (−3) × (−4) ?', ['−12', '12', '−7'], 1, 'Les nombres relatifs', 'Moins par moins donne plus : (−3) × (−4) = 12.'),
      Q('Un triangle rectangle a des côtés de l’angle droit de 3 cm et 4 cm. Son hypoténuse mesure…', ['5 cm', '7 cm', '25 cm'], 0, 'La propriété de Pythagore', '3² + 4² = 9 + 16 = 25, et √25 = 5 cm.'),
    ],
    lycee: [
      Q('Développe (x + 3)².', ['x² + 9', 'x² + 6x + 9', 'x² + 3x + 9'], 1, 'Les identités remarquables', '(a + b)² = a² + 2ab + b² : x² + 2 × 3 × x + 9 = x² + 6x + 9.'),
      Q('Quelles sont les solutions de x² = 16 ?', ['x = 4', 'x = 4 ou x = −4', 'x = 8'], 1, 'Les équations du second degré', '4² = 16 et (−4)² = 16 : il y a deux solutions.'),
      Q('Soit f(x) = 3x − 1. Quelle est l’image de 2 ?', ['5', '6', '7'], 0, 'Les fonctions', 'f(2) = 3 × 2 − 1 = 5.'),
      Q('Résous 3x − 7 > 2.', ['x > 3', 'x < 3', 'x > 5/3'], 0, 'Les inéquations', '3x > 9, donc x > 3 (on divise par 3, positif : le sens ne change pas).'),
      Q('On lance un dé équilibré. Quelle est la probabilité d’obtenir 6 ?', ['1/6', '1/3', '6'], 0, 'Les probabilités', 'Une issue favorable sur six issues possibles : 1/6.'),
    ],
  },
  'Français': {
    debut: [
      Q('Quel mot commence par le son « ch » ?', ['chat', 'sac', 'rat'], 0, 'Les sons et les lettres', '« chat » commence par « ch ».'),
      Q('Remets les mots dans l’ordre : « va / Koffi / l’école / à »', ['Koffi va à l’école.', 'Va Koffi à l’école.', 'L’école va à Koffi.'], 0, 'La phrase', 'Une phrase commence par une majuscule et suit l’ordre : qui ? fait quoi ? où ?'),
      Q('Quel est le pluriel de « un cheval » ?', ['des chevals', 'des chevaux', 'des chevaus'], 1, 'Le pluriel des noms', 'Les noms en « -al » font souvent leur pluriel en « -aux » : des chevaux.'),
      Q('« Aya mange une mangue. » Qui mange ?', ['la mangue', 'Aya', 'personne'], 1, 'La compréhension de phrase', 'C’est Aya qui fait l’action de manger.'),
      Q('Lequel de ces mots est un nom ?', ['courir', 'maison', 'joli'], 1, 'Les noms', '« maison » désigne une chose : c’est un nom. « courir » est un verbe, « joli » un adjectif.'),
    ],
    milieu: [
      Q('Conjugue « finir » au présent avec « nous ».', ['nous finissons', 'nous finons', 'nous finirons'], 0, 'La conjugaison du présent', 'Les verbes du 2e groupe prennent « -issons » avec « nous » : nous finissons.'),
      Q('Quel est le sujet dans « Les enfants jouent au ballon » ?', ['jouent', 'Les enfants', 'au ballon'], 1, 'Le groupe sujet', 'Qui est-ce qui joue ? Les enfants : c’est le sujet.'),
      Q('Complète : « Il ___ parti hier. »', ['ait', 'est', 'es'], 1, 'Les homophones grammaticaux', 'On peut dire « il était parti » : c’est le verbe être, « est ».'),
      Q('Quel est le contraire de « rapide » ?', ['lent', 'vite', 'fort'], 0, 'Le vocabulaire (contraires)', 'Le contraire de rapide est lent.'),
      Q('Quelle phrase est interrogative ?', ['Tu viens demain.', 'Viens-tu demain ?', 'Viens demain !'], 1, 'Les types de phrases', 'Elle pose une question et se termine par un point d’interrogation.'),
    ],
    college: [
      Q('Quelle est la nature de « rapidement » ?', ['un adjectif', 'un adverbe', 'un verbe'], 1, 'Les classes de mots', 'Les mots en « -ment » formés sur un adjectif sont souvent des adverbes.'),
      Q('« Elle a dit : “Je viendrai.” » Au discours indirect, cela donne :', ['Elle a dit qu’elle viendrait.', 'Elle a dit que je viendrai.', 'Elle a dit qu’elle viendra hier.'], 0, 'Le discours direct et indirect', 'On change le pronom (je → elle) et le temps : le futur devient conditionnel après un verbe au passé.'),
      Q('« Ses yeux sont des étoiles. » Quelle figure de style ?', ['une comparaison', 'une métaphore', 'une personnification'], 1, 'Les figures de style', 'Pas d’outil de comparaison (comme, tel…) : c’est une métaphore.'),
      Q('Complète : « Les mangues que j’ai ___ étaient mûres. »', ['mangé', 'mangées', 'mangés'], 1, 'L’accord du participe passé', 'Avec avoir, on accorde avec le COD placé avant : « que » = les mangues (féminin pluriel).'),
      Q('À quel temps est « nous chanterions » ?', ['au futur simple', 'au conditionnel présent', 'à l’imparfait'], 1, 'Les temps de l’indicatif et du conditionnel', 'Radical du futur + terminaison de l’imparfait : conditionnel présent.'),
    ],
    lycee: [
      Q('Dans un texte argumentatif, la thèse est…', ['l’opinion défendue par l’auteur', 'un exemple concret', 'le résumé du texte'], 0, 'L’argumentation', 'La thèse est la position que l’auteur veut faire admettre ; les arguments et exemples la soutiennent.'),
      Q('« Va, je ne te hais point » (Corneille) : quelle figure de style ?', ['une hyperbole', 'une litote', 'une anaphore'], 1, 'Les figures de style', 'La litote dit moins pour faire entendre plus : ici, « je t’aime ».'),
      Q('Le narrateur sait tout des pensées de tous les personnages : c’est la focalisation…', ['interne', 'externe', 'zéro (omnisciente)'], 2, 'La focalisation', 'Le narrateur omniscient voit tout et sait tout : focalisation zéro.'),
      Q('Un alexandrin compte…', ['8 syllabes', '10 syllabes', '12 syllabes'], 2, 'La versification', 'L’alexandrin est le vers de 12 syllabes.'),
      Q('Dans un commentaire composé, on…', ['résume le texte paragraphe par paragraphe', 'organise l’analyse en axes de lecture', 'donne seulement son avis'], 1, 'Le commentaire composé', 'On construit l’analyse autour de deux ou trois axes, appuyés sur des citations.'),
    ],
  },
  'Sciences': {
    debut: [
      Q('De quoi une plante a-t-elle besoin pour vivre ?', ['d’eau et de lumière', 'de sable seulement', 'de rien'], 0, 'La vie des plantes', 'Une plante a besoin d’eau, de lumière, d’air et de sels minéraux.'),
      Q('Quel animal pond des œufs ?', ['la poule', 'la chèvre', 'le chien'], 0, 'La vie des animaux', 'La poule pond des œufs ; la chèvre et le chien font des petits vivants.'),
      Q('Avant de manger, pour éviter les maladies, on doit…', ['se laver les mains au savon', 'courir', 'dormir'], 0, 'L’hygiène', 'Le lavage des mains au savon enlève les microbes.'),
      Q('Quand l’eau gèle, elle devient…', ['de la vapeur', 'de la glace', 'de l’air'], 1, 'L’eau et ses états', 'Au froid, l’eau liquide devient solide : la glace.'),
      Q('Quel aliment donne surtout de l’énergie au corps ?', ['le riz', 'le sel', 'l’eau'], 0, 'L’alimentation', 'Le riz, l’attiéké ou l’igname sont riches en sucres lents : ils donnent de l’énergie.'),
    ],
    milieu: [
      Q('Où commence la digestion ?', ['dans la bouche', 'dans l’estomac', 'dans les poumons'], 0, 'La digestion', 'Elle commence dans la bouche : les dents broient et la salive agit.'),
      Q('Le paludisme est transmis par…', ['la mouche', 'le moustique anophèle', 'l’eau du robinet'], 1, 'Les maladies et leur prévention', 'La femelle du moustique anophèle transmet le parasite en piquant.'),
      Q('Pour qu’une lampe s’allume, le circuit doit être…', ['ouvert', 'fermé', 'coupé'], 1, 'Le circuit électrique', 'Le courant ne passe que dans un circuit fermé.'),
      Q('Quand l’eau bout, elle se transforme en…', ['glace', 'vapeur d’eau', 'sel'], 1, 'Les changements d’état de l’eau', 'À 100 °C, l’eau liquide devient vapeur : c’est la vaporisation.'),
      Q('Dans la chaîne « herbe → criquet → poule », le criquet est…', ['un producteur', 'un consommateur', 'un décomposeur'], 1, 'Les relations alimentaires', 'Le criquet mange l’herbe : c’est un consommateur (l’herbe est le producteur).'),
    ],
    college: [
      Q('Quelle est l’unité de l’intensité du courant électrique ?', ['le volt', 'l’ampère', 'le watt'], 1, 'L’intensité du courant', 'L’intensité se mesure en ampères (A) avec un ampèremètre.'),
      Q('Quelle est la formule de la molécule d’eau ?', ['H₂O', 'CO₂', 'O₂'], 0, 'Atomes et molécules', 'Deux atomes d’hydrogène et un atome d’oxygène : H₂O.'),
      Q('Quel organe fait circuler le sang dans le corps ?', ['les poumons', 'le cœur', 'le foie'], 1, 'La circulation sanguine', 'Le cœur est une pompe qui propulse le sang dans les vaisseaux.'),
      Q('Le VIH s’attaque surtout…', ['aux os', 'au système de défense de l’organisme', 'à la peau'], 1, 'Le VIH et le sida', 'Le VIH détruit certaines cellules du système immunitaire.'),
      Q('Quel est le poids d’un objet de 2 kg ? (g = 10 N/kg)', ['2 N', '20 N', '0,2 N'], 1, 'La masse et le poids', 'P = m × g = 2 × 10 = 20 N.'),
    ],
    lycee: [
      Q('Un ion Na⁺ est un atome de sodium qui a…', ['gagné un électron', 'perdu un électron', 'perdu un proton'], 1, 'Les ions', 'Il a une charge positive : il a perdu un électron.'),
      Q('La mitose produit…', ['2 cellules identiques à la cellule mère', '4 cellules toutes différentes', 'des gamètes'], 0, 'La division cellulaire', 'La mitose est une reproduction conforme : 2 cellules filles identiques.'),
      Q('À 25 °C, une solution acide a un pH…', ['inférieur à 7', 'égal à 7', 'supérieur à 7'], 0, 'Le pH des solutions', 'pH < 7 : acide ; pH = 7 : neutre ; pH > 7 : basique.'),
      Q('L’énergie cinétique d’un corps de masse m et de vitesse v vaut…', ['m × v', '½ m v²', 'm g h'], 1, 'L’énergie cinétique', 'Ec = ½ m v² ; m g h est l’énergie potentielle de pesanteur.'),
      Q('La photosynthèse produit…', ['du dioxyde de carbone', 'du dioxygène et de la matière organique', 'de l’azote'], 1, 'La production de matière organique', 'Grâce à la lumière, la plante verte fabrique de la matière organique et rejette du dioxygène.'),
    ],
  },
  'Anglais': {
    debut: ANGLAIS_DEBUTANT,
    milieu: ANGLAIS_DEBUTANT,
    college: [
      Q('Complete: « She ___ to school every day. »', ['go', 'goes', 'going'], 1, 'Le présent simple', 'Avec he/she/it, on ajoute -s (ou -es) au présent simple : she goes.'),
      Q('What is the past of « eat »?', ['eated', 'ate', 'eaten'], 1, 'Les verbes irréguliers', 'eat – ate – eaten : le prétérit est « ate ».'),
      Q('Complete: « There ___ two books on the table. »', ['is', 'are', 'am'], 1, 'There is / there are', 'Two books est au pluriel : there are.'),
      Q('What is the opposite of « big »?', ['small', 'tall', 'long'], 0, 'Le vocabulaire (contraires)', 'Big (grand, gros) ↔ small (petit).'),
      Q('Complete: « Kofi is ___ than Ali. » (tall)', ['more tall', 'taller', 'tallest'], 1, 'Le comparatif', 'Adjectif court : on ajoute -er + than : taller than.'),
    ],
    lycee: [
      Q('Complete: « If I ___ rich, I would travel. »', ['am', 'were', 'will be'], 1, 'Le conditionnel (if + prétérit)', 'Situation imaginaire : if + prétérit (were), puis would.'),
      Q('Passive form of « They built this school in 1990. »', ['This school was built in 1990.', 'This school is built in 1990.', 'This school has build in 1990.'], 0, 'La voix passive', 'be au même temps (was) + participe passé (built).'),
      Q('Complete: « I have lived here ___ 2015. »', ['for', 'since', 'during'], 1, 'For / since', 'Since + un point de départ (2015) ; for + une durée.'),
      Q('She said, « I am tired. » → Reported speech:', ['She said she was tired.', 'She said I am tired.', 'She said she is tiring.'], 0, 'Le discours rapporté', 'On change le pronom et on recule le temps : am → was.'),
      Q('« Wildlife » means…', ['la faune sauvage', 'la vie en ville', 'la vie privée'], 0, 'Le vocabulaire thématique', 'Wildlife = les animaux et plantes sauvages, la faune.'),
    ],
  },
};

/** Toutes les questions disponibles pour une matière et une classe. */
export function banquePour(matiere: string, classe: string): QuestionDiag[] {
  const m = BANQUE[matiere] ? matiere : 'Mathématiques';
  const c = cyclePour(classe);
  return [...BANQUE[m][c], ...(PLUS[m]?.[c] || [])];
}

function melanger<T>(t: T[], hasard: () => number): T[] {
  const r = [...t];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/**
 * Tire n questions au hasard : d'abord celles qui n'ont pas été posées la dernière fois,
 * en variant les notions ; l'ordre des réponses est aussi mélangé.
 */
export function tirerQuestions(matiere: string, classe: string, n = 5, dejaVues: string[] = [], hasard: () => number = Math.random): QuestionDiag[] {
  const vues = new Set(dejaVues);
  const toutes = melanger(banquePour(matiere, classe), hasard);
  const ordre = [...toutes.filter(q => !vues.has(q.q)), ...toutes.filter(q => vues.has(q.q))];
  const choix: QuestionDiag[] = []; const notions = new Set<string>();
  for (const q of ordre) if (choix.length < n && !notions.has(q.notion)) { choix.push(q); notions.add(q.notion); }
  for (const q of ordre) if (choix.length < n && !choix.includes(q)) choix.push(q);
  return choix.map(q => {
    const ordreReponses = melanger(q.a.map((_, i) => i), hasard);
    return { ...q, a: ordreReponses.map(i => q.a[i]), correct: ordreReponses.indexOf(q.correct) };
  });
}

export const NB_QUESTIONS_DIAG = 5;

import { resoudreChiffres, faisable, motsPossibles, sansAccent } from "./solveur.js?v=2";

const $ = (id) => document.getElementById(id);
const hasard = (n) => Math.floor(Math.random() * n);
const melanger = (t) => {
  const r = [...t];
  for (let i = r.length - 1; i > 0; i--) {
    const j = hasard(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

/** Crée un élément : el("p", { className: "x" }, "texte", autreElement) */
function el(balise, props = {}, ...enfants) {
  const e = Object.assign(document.createElement(balise), props);
  e.append(...enfants);
  return e;
}
const bouton = (texte, action, className = "") => el("button", { type: "button", className, onclick: action }, texte);
const rangee = (...enfants) => el("div", { className: "rangee milieu" }, ...enfants);

/* ---------- Ce qu'on retient d'une fois à l'autre (sur l'appareil seulement) ---------- */

const idees = await (await fetch("donnees/idees.json")).json();
const CLE = "petit-bac";
const reglages = {
  joueurs: [], // { nom, points }
  categories: Object.keys(idees).slice(0, 5),
  perso: [],
  duree: { bac: 120, lettres: 60, chiffres: 60 },
  rares: false,
  ...JSON.parse(localStorage.getItem(CLE) ?? "{}"),
};
const garder = () => localStorage.setItem(CLE, JSON.stringify(reglages));

/* ---------- Le bol ---------- */

const PLACES = {
  1: [[200, 204, 210]],
  9: [[128, 122, 84], [204, 98, 84], [278, 128, 84], [94, 198, 84], [170, 186, 84], [246, 204, 84], [312, 206, 84], [146, 272, 84], [234, 288, 84]],
  // cinq petits nombres, le grand nombre, puis l'objectif au centre
  7: [[136, 112, 74], [204, 92, 74], [270, 116, 74], [100, 262, 74], [154, 306, 74], [242, 290, 68], [200, 200, 104]],
};
let penches = [];

function servir(textes, places, objectif = false) {
  if (textes.length <= 1 || !penches.length) penches = Array.from({ length: 9 }, () => hasard(25) - 12);
  const deja = $("pates").childElementCount;
  $("pates").replaceChildren(...textes.map((t, i) => {
    const [x, y, taille] = PLACES[places][i];
    const cible = objectif && i === textes.length - 1;
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    if (i >= deja || textes.length !== deja + 1) g.setAttribute("class", "neuve");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "text");
    p.setAttribute("transform", `translate(${x} ${y}) rotate(${cible ? 0 : penches[i] ?? 0})`);
    p.setAttribute("font-size", taille);
    if (cible) p.setAttribute("class", "objectif");
    p.textContent = t;
    g.append(p);
    return g;
  }));
  $("bol").setAttribute("aria-label", textes.length ? `Dans le bol : ${textes.join(", ")}` : "Bol de soupe");
}

/* ---------- Minuterie : le bord du bol se vide ---------- */

let minuterie = null;

function arreterMinuterie() {
  clearInterval(minuterie);
  minuterie = null;
  $("chrono").style.strokeDasharray = "0 100";
  verrou?.release();
  verrou = null;
}

let verrou = null; // empêche l'écran de s'éteindre pendant qu'on cherche
async function garderAllume() {
  try {
    const v = await navigator.wakeLock?.request("screen");
    if (minuterie) verrou = v; else v?.release();
  } catch { /* refusé (pile faible) : le jeu marche quand même */ }
}

/** Affiche les secondes et des boutons Pause et Fini ; appelle fin() quand c'est terminé. */
function chronometre(duree, fin, texteFin) {
  let reste = duree * 1000, avant = Date.now(), pause = false;
  const secondes = el("p", { className: "secondes" });
  const terminer = () => { arreterMinuterie(); fin(); };
  const peindre = () => {
    const s = Math.ceil(reste / 1000);
    secondes.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    $("chrono").style.strokeDasharray = `${(reste / duree) / 10} 100`;
    $("chrono").classList.toggle("presse", s <= 10);
  };
  const boutonPause = bouton("Pause", () => {
    pause = !pause;
    boutonPause.textContent = pause ? "Reprendre" : "Pause";
  });
  peindre();
  minuterie = setInterval(() => {
    const t = Date.now();
    if (!pause) reste = Math.max(0, reste - (t - avant));
    avant = t;
    peindre();
    if (!reste) {
      navigator.vibrate?.([200, 100, 200]);
      terminer();
    }
  }, 200);
  garderAllume();
  return [secondes, rangee(boutonPause, bouton(texteFin, terminer, "gros"))];
}

/* ---------- Morceaux communs ---------- */

function afficher(titre, ...contenu) {
  $("titre").textContent = titre;
  $("menu").hidden = titre === "Petit bac" && contenu[0].id === "carte";
  $("panneau").replaceChildren(...contenu);
  $("panneau").scrollTop = 0;
  scrollTo(0, 0);
}

const DUREES = { 30: "30 s", 60: "1 min", 120: "2 min", 180: "3 min" };
function choixDuree(jeu) {
  const boite = el("div", { className: "rangee" });
  boite.setAttribute("role", "group");
  boite.setAttribute("aria-label", "Temps");
  boite.append(...Object.entries(DUREES).map(([s, texte]) => {
    const b = bouton(texte, () => {
      reglages.duree[jeu] = +s;
      garder();
      for (const x of boite.children) x.setAttribute("aria-pressed", x === b);
    });
    b.setAttribute("aria-pressed", reglages.duree[jeu] === +s);
    return b;
  }));
  return boite;
}

/** Un bouton par joueur : chaque toucher passe à la valeur suivante, et ajuste son total. */
function jetons(valeurs) {
  return el("div", { className: "jetons" }, ...reglages.joueurs.map((j) => {
    let i = 0;
    const b = bouton("", () => {
      const avant = valeurs[i];
      i = (i + 1) % valeurs.length;
      j.points += valeurs[i] - avant;
      garder();
      peindre();
    });
    const peindre = () => {
      b.replaceChildren(`${j.nom} `, el("b", {}, `+${valeurs[i]}`));
      b.classList.toggle("marque", valeurs[i] > 0);
    };
    peindre();
    return b;
  }));
}

function gagnants(regle) {
  if (!reglages.joueurs.length) return [];
  return [el("div", { className: "categorie" },
    el("h2", {}, "Qui gagne la manche ?"),
    el("p", {}, regle),
    jetons([0, 5, 10]))];
}

/* ---------- Accueil ---------- */

function accueil() {
  arreterMinuterie();
  servir(["A", "7", "C", "2", "B", "É", "5", "Z", "9"], 9);

  const plat = (nom, description, action) =>
    el("button", { type: "button", onclick: action }, el("b", {}, nom), description);
  const carte = el("div", { id: "carte" },
    plat("Petit bac", "Une lettre, plusieurs catégories, un mot pour chacune.", preparerBac),
    plat("Des lettres", "Neuf lettres : qui trouve le mot le plus long ?", preparerLettres),
    plat("Des chiffres", "Six nombres : qui arrive le plus près de l'objectif ?", preparerChiffres));

  const nom = el("input", { type: "text", id: "nom", maxLength: 14, placeholder: "Prénom", autocomplete: "off" });
  nom.setAttribute("aria-label", "Prénom à ajouter");
  const ajout = el("form", { className: "rangee", onsubmit: (e) => {
    e.preventDefault();
    if (!nom.value.trim()) return;
    reglages.joueurs.push({ nom: nom.value.trim(), points: 0 });
    garder();
    accueil();
    $("nom").focus();
  } }, nom, el("button", {}, "Ajouter"));

  const joueurs = reglages.joueurs.map((j) => {
    const b = bouton(`${j.nom} : ${j.points} `, () => {
      reglages.joueurs.splice(reglages.joueurs.indexOf(j), 1);
      garder();
      accueil();
    });
    b.append(el("span", { ariaHidden: "true" }, "✕"));
    b.setAttribute("aria-label", `${j.nom}, ${j.points} points. Retirer`);
    return b;
  });
  const zero = bouton("Remettre à zéro", () => {
    for (const j of reglages.joueurs) j.points = 0;
    garder();
    accueil();
  });

  afficher("Petit bac", carte,
    el("h2", {}, "À table"),
    joueurs.length
      ? el("div", { className: "rangee" }, ...joueurs, zero)
      : el("p", {}, "Ajoute les joueurs pour compter les points (facultatif)."),
    ajout);
}

/* ---------- Petit bac ---------- */

const COURANTES = [..."abcdefghijlmnoprstuv"];
const RARES = [..."kqwxyz"];
let lettresDuBac = [];

function preparerBac() {
  arreterMinuterie();
  servir([], 1);
  const tirer = bouton("Tirer la lettre", jouerBac, "gros");
  const verifier = () => { tirer.disabled = !reglages.categories.length; };

  const choix = el("div", { className: "rangee" }, ...[...Object.keys(idees), ...reglages.perso].map((c) => {
    const b = bouton(c, () => {
      const pris = reglages.categories.includes(c);
      reglages.categories = pris ? reglages.categories.filter((x) => x !== c) : [...reglages.categories, c];
      b.setAttribute("aria-pressed", !pris);
      garder();
      verifier();
    });
    b.setAttribute("aria-pressed", reglages.categories.includes(c));
    return b;
  }));

  const champ = el("input", { type: "text", id: "perso", maxLength: 30, placeholder: "Une autre catégorie", autocomplete: "off" });
  champ.setAttribute("aria-label", "Une autre catégorie");
  const ajout = el("form", { className: "rangee", onsubmit: (e) => {
    e.preventDefault();
    const c = champ.value.trim();
    if (!c || idees[c] || reglages.perso.includes(c)) return;
    reglages.perso.push(c);
    reglages.categories.push(c);
    garder();
    preparerBac();
  } }, champ, el("button", {}, "Ajouter"));

  const rares = el("input", { type: "checkbox", checked: reglages.rares, onchange: () => {
    reglages.rares = rares.checked;
    lettresDuBac = [];
    garder();
  } });

  verifier();
  afficher("Petit bac",
    el("p", {}, "Chacun écrit ses réponses sur papier. Choisissez vos catégories."),
    choix, ajout,
    el("h2", {}, "Temps pour tout trouver"), choixDuree("bac"),
    el("label", { className: "case" }, rares, "Avec les lettres difficiles (K, Q, W, X, Y, Z)"),
    rangee(tirer));
}

function jouerBac() {
  // on épuise les lettres avant d'en revoir une
  if (!lettresDuBac.length) lettresDuBac = melanger(reglages.rares ? [...COURANTES, ...RARES] : COURANTES);
  const lettre = lettresDuBac.pop();
  servir([], 1);
  servir([lettre.toUpperCase()], 1);
  afficher("Petit bac",
    ...chronometre(reglages.duree.bac, () => corrigerBac(lettre), "J'ai fini !"),
    el("ul", { className: "en-jeu" }, ...reglages.categories.map((c) => el("li", {}, c))));
}

function corrigerBac(lettre) {
  const lignes = reglages.categories.map((c) => {
    const exemples = idees[c]?.[lettre] ?? [];
    const texte = el("p", { hidden: true }, exemples.length
      ? `${melanger(exemples).slice(0, 5).join(", ")}...`
      : "Pas d'idée pour cette lettre. À vous de juger !");
    const voir = bouton("Des idées", () => { texte.hidden = false; voir.hidden = true; });
    return el("div", { className: "categorie" },
      el("div", { className: "rangee" }, el("h2", {}, c), voir), texte, jetons([0, 1, 2]));
  });
  afficher("Petit bac",
    el("p", { className: "centre" }, reglages.joueurs.length
      ? "On pose les crayons ! 2 points pour un mot unique, 1 point si quelqu'un d'autre l'a aussi."
      : "On pose les crayons ! Chacun lit ses réponses."),
    ...lignes,
    rangee(bouton("Lettre suivante", jouerBac, "gros"), bouton("Catégories", preparerBac)));
}

/* ---------- Des lettres ---------- */

const VOYELLES = "aaaaaaaaaeeeeeeeeeeeeeeeiiiiiiiioooooouuuuuuy";
const CONSONNES = "bbccdddffgghhjklllllmmmnnnnnnppqrrrrrrssssssttttttvvwxz";
const NB_LETTRES = 9;
let lexique = null; // promesse d'une Map « ecole » -> « école » ; le fichier ne se charge qu'une fois

const chargerLexique = () => lexique ??= fetch("donnees/lexique.txt")
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
  .then((t) => new Map(t.trim().split("\n").map((m) => [sansAccent(m), m])))
  .catch((e) => { lexique = null; throw e; });

function preparerLettres() {
  arreterMinuterie();
  chargerLexique().catch(() => {}); // on prend de l'avance ; l'erreur s'affichera au besoin
  const sacs = { voyelle: melanger(VOYELLES), consonne: melanger(CONSONNES) };
  const tirage = [];
  const reste = el("p", { className: "centre" });
  const peindre = () => {
    const n = NB_LETTRES - tirage.length;
    reste.textContent = n === NB_LETTRES
      ? "Chacun son tour, demandez une voyelle ou une consonne."
      : `Encore ${n} lettre${n > 1 ? "s" : ""}.`;
  };
  const tirer = (sorte) => () => {
    tirage.push(sacs[sorte].pop());
    servir(tirage.map((c) => c.toUpperCase()), 9);
    if (tirage.length === NB_LETTRES) return jouerLettres(tirage);
    peindre();
  };
  servir([], 9);
  peindre();
  afficher("Des lettres", reste,
    rangee(bouton("Voyelle", tirer("voyelle"), "gros"), bouton("Consonne", tirer("consonne"), "gros")),
    el("h2", {}, "Temps pour chercher"), choixDuree("lettres"));
}

function jouerLettres(tirage) {
  afficher("Des lettres",
    el("p", { className: "centre" }, "Cherchez le mot le plus long. Chaque lettre du bol sert une seule fois."),
    ...chronometre(reglages.duree.lettres, () => corrigerLettres(tirage), "On a fini !"));
}

function corrigerLettres(tirage) {
  const verdict = el("p", { className: "centre" });
  verdict.setAttribute("role", "status");
  const solution = el("div");
  const manqueLexique = "Le dictionnaire n'est pas chargé. Vérifie la connexion, puis réessaie.";

  const mot = el("input", { type: "text", id: "mot", maxLength: 12, placeholder: "Un mot à vérifier", autocomplete: "off", autocapitalize: "none", spellcheck: false });
  mot.setAttribute("aria-label", "Un mot à vérifier");
  const verifier = el("form", { className: "rangee", onsubmit: async (e) => {
    e.preventDefault();
    const m = sansAccent(mot.value.trim());
    if (!m) return;
    try {
      const mots = await chargerLexique();
      verdict.textContent = !faisable(m, tirage)
        ? `« ${mot.value.trim()} » ne se fait pas avec ces lettres.`
        : mots.has(m)
          ? `« ${mots.get(m)} » est bon : ${m.length} lettres !`
          : `« ${mot.value.trim()} » n'est pas dans notre dictionnaire.`;
    } catch { verdict.textContent = manqueLexique; }
  } }, mot, el("button", {}, "Vérifier"));

  const voir = bouton("Voir la solution", async () => {
    try {
      const tous = await chargerLexique();
      const [meilleurs, ...plusCourts] = motsPossibles(tous.keys(), tirage);
      const liste = (mots, max) => mots.slice(0, max).map((m) => tous.get(m)).join(", ");
      solution.replaceChildren(...meilleurs
        ? [el("p", { className: "centre" }, `${meilleurs[0]} lettres, on ne peut pas faire plus long :`),
          el("p", { className: "mots" }, liste(meilleurs[1], 4)),
          el("ul", { className: "plus-courts" }, ...plusCourts.slice(0, 4).map(([n, mots]) =>
            el("li", {}, el("b", {}, `${n} lettres : `), liste(mots, 5))))]
        : [el("p", { className: "centre" }, "Aucun mot possible avec ces lettres !")]);
      voir.hidden = true;
    } catch { verdict.textContent = manqueLexique; }
  }, "gros");

  afficher("Des lettres",
    el("p", { className: "centre" }, "On compare ! Le mot le plus long de la table gagne. Un doute ? Vérifie-le."),
    verifier, verdict, solution, rangee(voir),
    ...gagnants("Touche le nom de qui a le mot le plus long : 5 points, ou 10 si on ne pouvait pas faire plus long."),
    rangee(bouton("Nouveau tirage", preparerLettres)));
}

/* ---------- Des chiffres ---------- */

function preparerChiffres() {
  arreterMinuterie();
  servir([], 7);
  afficher("Des chiffres",
    el("p", { className: "centre" }, "Avec + − × ÷, approchez l'objectif le plus possible. Chaque nombre sert une seule fois, et on n'est pas obligé de tous les prendre."),
    rangee(bouton("Tirer les nombres", jouerChiffres, "gros")),
    el("h2", {}, "Temps pour chercher"), choixDuree("chiffres"));
}

function jouerChiffres() {
  const petits = melanger([1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5);
  const nombres = [...petits, [10, 25, 50, 100][hasard(4)]];
  const objectif = 200 + hasard(801);
  servir([], 7);
  servir([...nombres, objectif], 7, true);
  afficher("Des chiffres",
    el("p", { className: "centre" }, `Objectif : ${objectif}, avec ${nombres.join(", ")}.`),
    ...chronometre(reglages.duree.chiffres, () => corrigerChiffres(nombres, objectif), "On a fini !"));
}

function corrigerChiffres(nombres, objectif) {
  const solution = el("div");
  const voir = bouton("Voir la solution", () => {
    const { valeur, ecart, etapes } = resoudreChiffres(nombres, objectif);
    solution.replaceChildren(
      el("p", { className: "centre" }, ecart
        ? `Impossible de tomber sur ${objectif}. Le plus près : ${valeur}.`
        : "Le compte est bon !"),
      el("ol", { className: "solution" }, ...etapes.map((e) => el("li", {}, e))));
    voir.hidden = true;
  }, "gros");
  afficher("Des chiffres",
    el("p", { className: "centre" }, `Objectif : ${objectif}, avec ${nombres.join(", ")}. Qui est le plus près ? Montrez vos calculs !`),
    solution, rangee(voir),
    ...gagnants("Touche le nom de qui est le plus près : 5 points, ou 10 si on ne pouvait pas faire mieux."),
    rangee(bouton("Nouveau tirage", preparerChiffres)));
}

$("menu").addEventListener("click", accueil);
accueil();
navigator.serviceWorker?.register("sw.js");

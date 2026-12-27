// Moteurs de résolution, sans dépendance à la page (testés dans tests.mjs).

/**
 * Le compte est bon : cherche la meilleure solution en essayant tout.
 * Pour chaque sous-ensemble de nombres, on calcule toutes les valeurs possibles,
 * à partir des paires de sous-ensembles plus petits qui le composent.
 * Règles du jeu : résultats entiers et positifs, chaque nombre sert une fois au plus.
 * À écart égal, la solution qui utilise le moins de nombres gagne.
 */
export function resoudreChiffres(nombres, objectif) {
  const n = nombres.length;
  const plein = (1 << n) - 1;
  const valeurs = []; // valeurs[masque] = Map(valeur -> [a, op, b, masqueA, masqueB])
  const taille = (m) => { let t = 0; for (; m; m &= m - 1) t++; return t; };
  const masques = Array.from({ length: plein }, (_, i) => i + 1).sort((a, b) => taille(a) - taille(b));
  let mieux = null;

  const retenir = (v, masque, origine) => {
    const ecart = Math.abs(v - objectif);
    if (!mieux || ecart < mieux.ecart) mieux = { ecart, valeur: v, masque, origine };
  };

  for (const m of masques) {
    // rien ne sert d'essayer plus de nombres si le compte est déjà bon
    if (mieux?.ecart === 0 && taille(m) > taille(mieux.masque)) break;
    const table = new Map();
    const garder = m !== plein; // la dernière table ne sert à aucune autre
    const noter = (v, a, op, b, ma, mb) => {
      if (garder) { if (!table.has(v)) table.set(v, [a, op, b, ma, mb]); }
      retenir(v, m, [a, op, b, ma, mb]);
    };
    if (taille(m) === 1) {
      const v = nombres[Math.log2(m)];
      table.set(v, null);
      retenir(v, m, null);
    }
    for (let s = (m - 1) & m; s; s = (s - 1) & m) {
      const t = m ^ s;
      if (s < t) continue; // chaque paire une seule fois
      for (const x of valeurs[s].keys()) for (const y of valeurs[t].keys()) {
        const [a, b, ma, mb] = x >= y ? [x, y, s, t] : [y, x, t, s];
        noter(a + b, a, "+", b, ma, mb);
        if (a !== b) noter(a - b, a, "−", b, ma, mb);
        if (b !== 1) {
          noter(a * b, a, "×", b, ma, mb);
          if (a % b === 0) noter(a / b, a, "÷", b, ma, mb);
        }
      }
    }
    valeurs[m] = table;
  }

  const etapes = [];
  const derouler = (v, origine) => {
    if (!origine) return;
    const [a, op, b, ma, mb] = origine;
    derouler(a, valeurs[ma].get(a));
    derouler(b, valeurs[mb].get(b));
    etapes.push(`${a} ${op} ${b} = ${v}`);
  };
  derouler(mieux.valeur, mieux.origine);
  return { valeur: mieux.valeur, ecart: mieux.ecart, etapes };
}

/** « Forêt » devient « foret » : aux lettres, les accents ne comptent pas. */
export const sansAccent = (s) =>
  s.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").normalize("NFD").replace(/\p{M}/gu, "");

/** Vrai si le mot s'écrit avec les lettres tirées, chacune servant une fois. */
export function faisable(mot, lettres) {
  const reste = [...lettres];
  return [...mot].every((c) => {
    const i = reste.indexOf(c);
    if (i < 0) return false;
    reste.splice(i, 1);
    return true;
  });
}

/**
 * Tous les mots possibles, groupés par longueur, du plus long au plus court : [[9, [...]], [8, [...]]]
 * Dans chaque groupe, l'ordre est celui du lexique (les plus courants d'abord).
 */
export function motsPossibles(lexique, lettres) {
  const groupes = new Map();
  for (const mot of lexique) {
    if (mot.length > lettres.length || !faisable(mot, lettres)) continue;
    if (!groupes.has(mot.length)) groupes.set(mot.length, []);
    groupes.get(mot.length).push(mot);
  }
  return [...groupes].sort((a, b) => b[0] - a[0]);
}

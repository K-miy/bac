import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resoudreChiffres, faisable, motsPossibles, sansAccent } from "./solveur.js";

const lexique = readFileSync(new URL("donnees/lexique.txt", import.meta.url), "utf8").trim().split("\n").map(sansAccent);
const hasard = (n) => Math.floor(Math.random() * n);

// Force brute écrite autrement : on remplace deux nombres par leur résultat, encore et encore.
function ecartForceBrute(nombres, objectif) {
  let mieux = Infinity;
  const vus = new Set();
  (function essayer(liste) {
    const cle = liste.join();
    if (vus.has(cle)) return;
    vus.add(cle);
    for (const x of liste) mieux = Math.min(mieux, Math.abs(x - objectif));
    for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) {
      const a = Math.max(liste[i], liste[j]), b = Math.min(liste[i], liste[j]);
      const reste = liste.filter((_, k) => k !== i && k !== j);
      for (const v of [a + b, a - b, a * b, a % b ? 0 : a / b]) {
        if (v > 0) essayer([...reste, v].sort((x, y) => x - y));
      }
    }
  })([...nombres].sort((x, y) => x - y));
  return mieux;
}

test("chiffres : aussi bon que la force brute, et des étapes justes", () => {
  for (let k = 0; k < 12; k++) {
    const nombres = [...Array.from({ length: 5 }, () => 1 + hasard(9)), [10, 25, 50, 100][k % 4]];
    const objectif = 200 + hasard(801);
    const s = resoudreChiffres(nombres, objectif);
    assert.equal(s.ecart, ecartForceBrute(nombres, objectif), `${nombres} -> ${objectif}`);
    const dispo = [...nombres];
    for (const e of s.etapes) {
      const [, a, op, b, v] = e.match(/^(\d+) (.) (\d+) = (\d+)$/);
      for (const x of [a, b]) {
        assert(dispo.includes(+x), `${x} n'est pas disponible dans ${e}`);
        dispo.splice(dispo.indexOf(+x), 1);
      }
      assert.equal({ "+": +a + +b, "−": a - b, "×": a * b, "÷": a / b }[op], +v);
      dispo.push(+v);
    }
    assert(dispo.includes(s.valeur));
  }
});

test("lettres : chaque lettre sert une seule fois", () => {
  assert(faisable("chats", [..."tsahcxyze"]));
  assert(!faisable("assis", [..."asixyzebc"]));
});

test("lettres : les mots possibles, du plus long au plus court", () => {
  assert.deepEqual(motsPossibles(lexique, [..."uaesviasx"])[0], [9, ["vaisseaux"]]);
  const tirage = [..."rtaeuinsl"];
  const groupes = motsPossibles(lexique, tirage);
  assert(!lexique.some((m) => m.length > groupes[0][0] && faisable(m, tirage)));
  for (const [n, mots] of groupes) assert(mots.length && mots.every((m) => m.length === n && faisable(m, tirage)));
  assert(groupes.every(([n], i) => !i || n < groupes[i - 1][0]));
  assert.deepEqual(motsPossibles(lexique, [..."bcdfghjkl"]), []);
});

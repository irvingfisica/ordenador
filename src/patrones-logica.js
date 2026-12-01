// Lógica de los patrones de ordenamiento (sin DOM, para poder probarla aparte).
//
// Un patrón se infiere a partir de un fragmento seleccionado en un título de ejemplo.
// Se busca un "ancla" de texto a la izquierda y otra a la derecha del fragmento que
// también aparezcan en los demás títulos; lo que queda entre las anclas es el valor
// del patrón en cada título.

const MAX_CANDIDATOS = 12;

const clase = c => /[\p{L}\p{N}]/u.test(c) ? "a" : /\s/u.test(c) ? "s" : "o";

const escRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Anclas izquierdas posibles: sufijos del texto anterior que empiezan en un cambio de tipo de
// carácter (letra/número, espacio, puntuación).
function anclasIzquierda(contexto) {
  if (contexto === "") return [null]; // el fragmento está al inicio del título
  const lista = [];
  for (let p = contexto.length - 1; p >= 0 && lista.length < MAX_CANDIDATOS; p--) {
    const corte = p === 0 || clase(contexto[p - 1]) !== clase(contexto[p]);
    if (corte) lista.push(contexto.slice(p));
  }
  return lista;
}

// Anclas derechas posibles: prefijos del texto posterior que terminan en un cambio de tipo.
function anclasDerecha(contexto) {
  if (contexto === "") return [null]; // el fragmento está al final del título
  const lista = [];
  for (let p = 1; p <= contexto.length && lista.length < MAX_CANDIDATOS; p++) {
    const corte = p === contexto.length || clase(contexto[p - 1]) !== clase(contexto[p]);
    if (corte) lista.push(contexto.slice(0, p));
  }
  return lista;
}

// Describe el fragmento por su forma y no por su texto: "2do. trim." → número, letras, ".", espacio,
// letras, ".". Así un ancla corta (un espacio) basta para encontrarlo aunque el texto que lo rodea
// cambie (por ejemplo, el año). La versión "flexible" no distingue letras de números.
function formaDe(fragmento, flexible) {
  let re = "";
  let k = 0;
  while (k < fragmento.length) {
    const tipo = clase(fragmento[k]);
    let j = k;
    while (j < fragmento.length && clase(fragmento[j]) === tipo) j++;
    const trozo = fragmento.slice(k, j);
    if (tipo === "s") re += "\\s+";
    else if (tipo === "o") re += escRegex(trozo);
    else if (flexible) re += "[\\p{L}\\p{N}]+";
    else re += trozo.match(/\p{N}+|[^\p{N}]+/gu).map(t => /\p{N}/u.test(t) ? "\\p{N}+" : "[^\\p{N}\\s\\p{P}\\p{S}]+").join("");
    k = j;
  }
  return re;
}

const CAPTURA_LIBRE = "[\\s\\S]+?";

export function construirRegex(izq, der, codicioso, captura = CAPTURA_LIBRE) {
  const pre = izq === null ? "" : (codicioso ? "[\\s\\S]*" : "[\\s\\S]*?") + escRegex(izq);
  const post = der === null ? "$" : "(?=" + escRegex(der) + ")";
  return new RegExp("^(" + pre + ")(" + captura + ")" + post, "u");
}

/**
 * Infiere el patrón de un fragmento.
 * @param {string} ejemplo  título donde se seleccionó
 * @param {number} inicio   posición inicial del fragmento en el título
 * @param {number} fin      posición final (exclusiva)
 * @param {string[]} titulos todos los títulos del conjunto
 * @returns {{izq: string|null, der: string|null, codicioso: boolean, coincidencias: number}}
 */
export function inferirPatron(ejemplo, inicio, fin, titulos) {
  const candIzq = anclasIzquierda(ejemplo.slice(0, inicio));
  const candDer = anclasDerecha(ejemplo.slice(fin));
  const fragmento = ejemplo.slice(inicio, fin);
  const capturas = [...new Set([CAPTURA_LIBRE, formaDe(fragmento, false), formaDe(fragmento, true)])];

  let mejor = null;
  for (const captura of capturas) {
    for (const izq of candIzq) {
      for (const der of candDer) {
        // Con dos anclas que solo son espacios el patrón aceptaría cualquier palabra de cualquier título.
        const debil = a => a !== null && !/\S/u.test(a);
        if (debil(izq) && debil(der)) continue;

        for (const codicioso of [false, true]) {
          const re = construirRegex(izq, der, codicioso, captura);
          const m = re.exec(ejemplo);
          // El patrón debe reproducir exactamente lo que se seleccionó en el ejemplo.
          if (!m || m[1].length !== inicio || m[2].length !== fin - inicio) continue;

          const coincidencias = titulos.filter(t => re.test(t)).length;
          const largo = (izq?.length ?? 0) + (der?.length ?? 0);
          // Gana el que encuentra el valor en más títulos; a igualdad, el de anclas más largas
          // (más específico). A igualdad total se queda el primero: captura libre y no codicioso.
          if (!mejor
            || coincidencias > mejor.coincidencias
            || (coincidencias === mejor.coincidencias && largo > mejor.largo)) {
            mejor = { izq, der, codicioso, captura, coincidencias, largo };
          }
        }
      }
    }
  }
  return mejor;
}

/** Posición y valor del patrón en un título, o null si no aparece. */
export function aplicarPatron(patron, titulo) {
  const m = construirRegex(patron.izq, patron.der, patron.codicioso, patron.captura).exec(titulo);
  if (!m) return null;
  const inicio = m[1].length;
  return { inicio, fin: inicio + m[2].length, valor: m[2].trim() };
}

// ---------- Comparación de valores ----------
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
  "septiembre", "octubre", "noviembre", "diciembre"];

const normalizar = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function indiceMes(valor) {
  const v = normalizar(valor).replace(/\.$/, "");
  if (v === "setiembre") return 8;
  if (v.length < 3) return -1;
  return MESES.findIndex(m => m === v || m.startsWith(v));
}

const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

/**
 * Devuelve la forma de comparar los valores de un patrón: por mes si todos los valores son
 * meses; si no, orden natural (los números se comparan como números: 1er < 2do < 10mo).
 */
export function comparadorPara(valores) {
  const distintos = [...new Set(valores)];
  if (distintos.length && distintos.every(v => indiceMes(v) >= 0)) {
    return { tipo: "meses", comparar: (a, b) => indiceMes(a) - indiceMes(b) };
  }
  return { tipo: "natural", comparar: (a, b) => collator.compare(a, b) };
}

/**
 * Ordena ids según los criterios en cascada. Cada criterio: {valores: Map(id -> valor), comparar, direccion (1|-1)}.
 * Los recursos sin coincidencia en un criterio van después de los que sí la tienen.
 * El orden es estable: a igualdad se conserva el orden actual.
 */
export function ordenarPorCriterios(ids, criterios) {
  return [...ids].sort((a, b) => {
    for (const c of criterios) {
      const va = c.valores.get(a), vb = c.valores.get(b);
      if (va === undefined && vb === undefined) continue;
      if (va === undefined) return 1;
      if (vb === undefined) return -1;
      const r = c.comparar(va, vb) * c.direccion;
      if (r !== 0) return r;
    }
    return 0;
  });
}

// Interfaz del ordenamiento automático por fragmentos del título.
import { inferirPatron, aplicarPatron, comparadorPara, ordenarPorCriterios } from './patrones-logica.js';

const MAX_CRITERIOS = 4;

const estadoP = {
  conjuntoId: null,
  criterios: [], // {patron, ejemplo, direccion, valores: Map, rangos: Map, comparar, tipo}
  modo: false,
};

let ctx = null; // {conjuntoId, recursos, sortable, lista, panel, actualizarVista, avisar}

/**
 * Monta el panel de patrones sobre la lista de recursos recién pintada.
 * Los criterios se conservan si se vuelve a cargar el mismo conjunto.
 */
export function montarPatrones(contexto) {
  ctx = contexto;
  if (estadoP.conjuntoId !== ctx.conjuntoId) {
    estadoP.conjuntoId = ctx.conjuntoId;
    estadoP.criterios = [];
  }
  estadoP.modo = false;
  ctx.lista.addEventListener("mouseup", alSeleccionar);
  recalcular();
  pintarPanel();
  pintarTitulos();
}

function titulos() {
  return ctx.recursos.map(r => r.name || "");
}

function recalcular() {
  for (const c of estadoP.criterios) {
    c.valores = new Map();
    c.rangos = new Map();
    for (const r of ctx.recursos) {
      const m = aplicarPatron(c.patron, r.name || "");
      if (m) {
        c.valores.set(r.id, m.valor);
        c.rangos.set(r.id, m);
      }
    }
    Object.assign(c, comparadorPara([...c.valores.values()]));
  }
}

// ---------- Selección ----------
function alSeleccionar() {
  if (!estadoP.modo) return;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return;

  const range = sel.getRangeAt(0);
  const elemento = n => (n.nodeType === Node.TEXT_NODE ? n.parentElement : n)?.closest(".titulo");
  const titulo = elemento(range.startContainer);
  if (!titulo || titulo !== elemento(range.endContainer)) {
    ctx.avisar("Selecciona un fragmento dentro de un solo título.", "warning");
    sel.removeAllRanges();
    return;
  }

  const previo = document.createRange();
  previo.selectNodeContents(titulo);
  previo.setEnd(range.startContainer, range.startOffset);
  let inicio = previo.toString().length;
  let fin = inicio + range.toString().length;
  sel.removeAllRanges();

  const id = titulo.closest("li").dataset.id;
  const texto = ctx.recursos.find(r => r.id === id)?.name || "";
  // Quitar espacios de las orillas de la selección.
  while (inicio < fin && /\s/u.test(texto[inicio])) inicio++;
  while (fin > inicio && /\s/u.test(texto[fin - 1])) fin--;
  if (inicio >= fin) return;

  agregarCriterio(texto, inicio, fin);
}

function agregarCriterio(texto, inicio, fin) {
  if (estadoP.criterios.length >= MAX_CRITERIOS) {
    ctx.avisar(`Puedes elegir hasta ${MAX_CRITERIOS} fragmentos.`, "warning");
    return;
  }

  const patron = inferirPatron(texto, inicio, fin, titulos());
  if (!patron) {
    ctx.avisar("No se pudo identificar un patrón con ese fragmento.", "warning");
    return;
  }

  const igual = estadoP.criterios.some(c =>
    c.patron.izq === patron.izq && c.patron.der === patron.der
    && c.patron.codicioso === patron.codicioso && c.patron.captura === patron.captura);
  if (igual) {
    ctx.avisar("Ese fragmento ya está elegido.", "info");
    return;
  }

  estadoP.criterios.push({ patron, ejemplo: texto.slice(inicio, fin), direccion: 1 });
  if (estadoP.criterios.length >= MAX_CRITERIOS) cambiarModo(false);
  refrescar();
}

function cambiarModo(activo) {
  estadoP.modo = activo;
  ctx.sortable?.option("disabled", activo);
  ctx.lista.classList.toggle("modo-patron", activo);
  pintarPanel();
}

function refrescar() {
  recalcular();
  pintarPanel();
  pintarTitulos();
}

// ---------- Acciones ----------
function ordenar() {
  const ids = Array.from(ctx.lista.children).map(li => li.dataset.id);
  const porId = new Map(Array.from(ctx.lista.children).map(li => [li.dataset.id, li]));
  for (const id of ordenarPorCriterios(ids, estadoP.criterios)) ctx.lista.appendChild(porId.get(id));
  ctx.actualizarVista();
  ctx.avisar("Lista ordenada. Revísala y usa «Guardar orden en la PNDA» para enviarla.", "success");
}

function quitar(i) {
  estadoP.criterios.splice(i, 1);
  refrescar();
}

function subir(i) {
  if (i === 0) return;
  const [c] = estadoP.criterios.splice(i, 1);
  estadoP.criterios.splice(i - 1, 0, c);
  refrescar();
}

// ---------- Pintado ----------
function pintarPanel() {
  const panel = ctx.panel;
  panel.innerHTML = "";

  const total = ctx.recursos.length;
  const n = estadoP.criterios.length;

  const card = el("div", "card card-body mb-3 patrones");
  card.append(
    el("div", "fw-semibold mb-1", "Ordenamiento automático por fragmentos del título"),
    el("p", "small text-muted mb-2",
      `Activa la selección y marca con el mouse una parte del título de cualquier recurso; la herramienta busca la parte equivalente en todos los títulos. Puedes elegir de 1 a ${MAX_CRITERIOS} fragmentos: se ordena primero por el fragmento 1, luego por el 2, y así sucesivamente.`),
  );

  const botones = el("div", "d-flex gap-2 flex-wrap mb-2");
  const bModo = el("button", `btn btn-sm ${estadoP.modo ? "btn-warning" : "btn-outline-primary"}`,
    estadoP.modo ? '<i class="bi bi-cursor-text"></i> Terminar selección' : '<i class="bi bi-cursor-text"></i> Seleccionar fragmentos', true);
  bModo.disabled = !estadoP.modo && n >= MAX_CRITERIOS;
  bModo.addEventListener("click", () => cambiarModo(!estadoP.modo));

  const bOrdenar = el("button", "btn btn-sm btn-primary", '<i class="bi bi-sort-down"></i> Ordenar con estos fragmentos', true);
  bOrdenar.disabled = n === 0;
  bOrdenar.addEventListener("click", ordenar);

  const bQuitar = el("button", "btn btn-sm btn-outline-secondary", '<i class="bi bi-x-circle"></i> Quitar todos', true);
  bQuitar.disabled = n === 0;
  bQuitar.addEventListener("click", () => { estadoP.criterios = []; refrescar(); });

  botones.append(bModo, bOrdenar, bQuitar);
  card.append(botones);

  if (estadoP.modo) {
    card.append(el("div", "small text-warning-emphasis mb-2",
      "Modo selección: el arrastre está desactivado. Selecciona un fragmento de un título."));
  }

  estadoP.criterios.forEach((c, i) => {
    const fila = el("div", "d-flex align-items-center gap-2 flex-wrap small criterio py-1 border-top");
    fila.append(el("span", `badge patron-${i + 1} patron-badge`, String(i + 1)));
    fila.append(el("span", "", `Ejemplo: <span class="frag patron-${i + 1}">${esc(c.ejemplo)}</span>`, true));

    const encontrados = c.valores.size;
    const cobertura = el("span", encontrados < total ? "text-warning-emphasis" : "text-muted",
      `${encontrados} de ${total} recursos` + (encontrados < total ? " (los demás van al final)" : ""));
    fila.append(cobertura);

    const distintos = [...new Set(c.valores.values())].sort((a, b) => c.comparar(a, b) * c.direccion);
    const muestra = distintos.slice(0, 6).map(esc).join(" → ") + (distintos.length > 6 ? " → …" : "");
    const vista = el("span", "text-muted flex-grow-1 valores", `${distintos.length} valores: ${muestra}`, true);
    vista.title = distintos.join("\n") + (c.tipo === "meses" ? "\n(ordenados como meses)" : "");
    fila.append(vista);

    const bDir = el("button", "btn btn-sm btn-outline-secondary",
      c.direccion === 1 ? '<i class="bi bi-sort-alpha-down"></i> Ascendente' : '<i class="bi bi-sort-alpha-up-alt"></i> Descendente', true);
    bDir.addEventListener("click", () => { c.direccion *= -1; pintarPanel(); });

    const bSubir = el("button", "btn btn-sm btn-outline-secondary", '<i class="bi bi-arrow-up"></i>', true);
    bSubir.title = "Dar más prioridad";
    bSubir.disabled = i === 0;
    bSubir.addEventListener("click", () => subir(i));

    const bQuitarUno = el("button", "btn btn-sm btn-outline-danger", '<i class="bi bi-x-lg"></i>', true);
    bQuitarUno.title = "Quitar este fragmento";
    bQuitarUno.addEventListener("click", () => quitar(i));

    fila.append(bDir, bSubir, bQuitarUno);
    card.append(fila);
  });

  panel.append(card);
}

// Resalta en cada título el fragmento de cada criterio con su color.
function pintarTitulos() {
  for (const li of ctx.lista.children) {
    const titulo = li.querySelector(".titulo");
    const texto = ctx.recursos.find(r => r.id === li.dataset.id)?.name || "(sin nombre)";
    const dueño = new Array(texto.length).fill(-1);

    // Del último al primero, para que el de más prioridad quede encima si se enciman.
    for (let i = estadoP.criterios.length - 1; i >= 0; i--) {
      const r = estadoP.criterios[i].rangos?.get(li.dataset.id);
      if (r) for (let k = r.inicio; k < r.fin; k++) dueño[k] = i;
    }

    let html = "";
    let k = 0;
    while (k < texto.length) {
      let j = k;
      while (j < texto.length && dueño[j] === dueño[k]) j++;
      const trozo = esc(texto.slice(k, j));
      html += dueño[k] < 0 ? trozo : `<span class="frag patron-${dueño[k] + 1}">${trozo}</span>`;
      k = j;
    }
    titulo.innerHTML = html || esc(texto);
  }
}

function el(tag, clase, contenido, esHtml = false) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (contenido !== undefined) {
    if (esHtml) e.innerHTML = contenido; else e.textContent = contenido;
  }
  return e;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

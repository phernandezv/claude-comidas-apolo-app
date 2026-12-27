import {
  RACION, totalDia, gramosBolsita, carneBolsita, verduraBolsita, proporcion,
  desdeCarne, desdeVerdura, conLoQueTengo, paraDias, aGramos, cuantoQueda, planTandas, rendimiento,
  estadoPreparaciones, historialPreparaciones, mezclaAjustada, parTanda, sumarDias, diasEntre, DIAS_POR_PREPARACION, bolsitasPorPreparacion,
} from "./calc.js?v=2026-12-27a"; // misma versión que en index.html
import { compartido, copiaRapida, cargar, enviar } from "./datos.js?v=2026-12-27a";

const $ = (sel) => document.querySelector(sel);
const nf = (dec) => new Intl.NumberFormat("es-CR", { maximumFractionDigits: dec });

// 1250 → "1,25 kg (1 250 g)"; 225 → "225 g".
function peso(g) {
  if (g >= 1000) return `${nf(2).format(g / 1000)} kg <span class="muted">(${nf(0).format(g)} g)</span>`;
  return `${nf(0).format(g)} g`;
}
const num = (n, dec = 1) => nf(dec).format(n);
const plural = (n, uno, varios) => (n === 1 ? uno : varios);

// Lee un input numérico; vacío o inválido → null.
function leer(input) {
  const v = parseFloat(input.value.replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : null;
}

function linea(etiqueta, valor, clase = "") {
  return `<div class="line ${clase}"><span>${etiqueta}</span><strong>${valor}</strong></div>`;
}

function lineasRendimiento(r) {
  const resto = r.restoGramos >= 1 ? ` <span class="muted">(sobran ${peso(r.restoGramos)})</span>` : "";
  return linea("Bolsitas de " + gramosBolsita + " g", `${r.bolsitas}${resto}`, "big") +
    linea("Alcanza para", `${num(r.dias)} ${plural(r.dias, "día", "días")}`);
}

// ---- Tema claro/oscuro (claro por defecto; la elección se guarda en este navegador) ----
const meta = document.querySelector('meta[name="theme-color"]');
function aplicarTema(tema) {
  document.documentElement.dataset.theme = tema;
  $("#tema").textContent = tema === "dark" ? "☀️ Claro" : "🌙 Oscuro";
  meta.content = tema === "dark" ? "#5e3a0c" : "#d98a2b";
}
aplicarTema(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
$("#tema").addEventListener("click", () => {
  const tema = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  aplicarTema(tema);
  try { localStorage.setItem("apolo.tema", tema); } catch { /* sin almacenamiento: dura mientras la página esté abierta */ }
});

// ---- Ración diaria (texto informativo) ----
const info = {
  carneDia: peso(RACION.carneDia),
  verduraDia: peso(RACION.verduraDia),
  totalDia: peso(totalDia),
  tomasDia: RACION.tomasDia,
  gramosBolsita: peso(gramosBolsita),
  carneBolsita: peso(carneBolsita),
  verduraBolsita: peso(verduraBolsita),
  proporcion: num(proporcion, 2),
  pctCarne: num((RACION.carneDia / totalDia) * 100, 0) + " %",
  pctVerdura: num((RACION.verduraDia / totalDia) * 100, 0) + " %",
};
document.querySelectorAll("[data-v]").forEach((el) => { el.innerHTML = info[el.dataset.v]; });

// ---- Convertidor ----
function convertir() {
  const tipo = document.querySelector("input[name=conv-tipo]:checked").value;
  $("#conv-label").textContent = tipo === "carne" ? "Carne" : "Verdura";
  const cant = leer($("#conv-cant"));
  const out = $("#conv-res");
  if (!cant) { out.innerHTML = ""; return; }
  const g = aGramos(cant, $("#conv-unidad").value);
  const r = tipo === "carne" ? desdeCarne(g) : desdeVerdura(g);
  out.innerHTML =
    (tipo === "carne"
      ? linea("Verdura necesaria", peso(r.verdura), "big verdura")
      : linea("Carne necesaria", peso(r.carne), "big carne")) +
    linea("Mezcla total", peso(r.total)) +
    lineasRendimiento(r);
}
["#conv-cant", "#conv-unidad"].forEach((s) => $(s).addEventListener("input", convertir));
document.querySelectorAll("input[name=conv-tipo]").forEach((el) => el.addEventListener("change", convertir));

// ---- Preparar con lo que tengo ----
function botonRegistrar(n) {
  if (!n) return "";
  return `<button class="btn primary full registrar" type="button" data-bolsitas="${n}">` +
    `Registrar ${n} ${plural(n, "bolsita", "bolsitas")} como preparación</button>`;
}

// Tamaño de las tandas: se recuerda en este navegador (la taza no cambia).
const CLAVE_TANDA = "apolo.tanda.v1";
try {
  const t = JSON.parse(localStorage.getItem(CLAVE_TANDA));
  const vieja = JSON.parse(localStorage.getItem("apolo.taza.v1")); // versión anterior: mezcla que cabe en la taza
  if (t) {
    $("#tan-cant").value = t.cantidad; $("#tan-unidad").value = t.unidad; $("#tan-base").value = t.base;
  } else if (vieja?.cantidad) {
    $("#tan-cant").value = vieja.cantidad; $("#tan-unidad").value = vieja.unidad; $("#tan-base").value = "mezcla";
  }
} catch { /* sin almacenamiento */ }

// Lo que se va a usar según el paso 2 (gramos); null mientras falten datos.
let uso = null;

function preparar() {
  const unidad = $("#prep-unidad").value;
  let c = leer($("#prep-carne"));
  let v = leer($("#prep-verdura"));
  const out = $("#prep-res");
  // Si uno de los dos está vacío, se calcula el ideal para el otro.
  const verduraIdeal = c > 0 && $("#prep-verdura").value.trim() === "";
  const carneIdeal = v > 0 && $("#prep-carne").value.trim() === "";
  if (verduraIdeal) v = c / proporcion;
  if (carneIdeal) c = v * proporcion;
  const listo = c !== null && v !== null && (c > 0 || v > 0);
  $("#prep-pasos").hidden = !listo;
  $("#prep-vacio").hidden = listo;
  uso = null;
  if (!listo) { tandas(); tandaSuelta(); return; }

  const carne = aGramos(c, unidad);
  const verdura = aGramos(v, unidad);
  const r = conLoQueTengo(carne, verdura);
  // Menos de 1 g de diferencia se toma como proporción exacta.
  const cuadra = !r.limita || (r.sobraCarne < 1 && r.sobraVerdura < 1);
  const sePuedeTodo = carne > 0 && verdura > 0;
  $("#prep-modo-wrap").hidden = cuadra || !sePuedeTodo;
  const modo = cuadra || !sePuedeTodo ? "exacta" : document.querySelector("input[name=prep-modo]:checked").value;

  let html = "";
  if (verduraIdeal) html += linea("Verdura ideal para esa carne", peso(verdura), "big verdura");
  if (carneIdeal) html += linea("Carne ideal para esa verdura", peso(carne), "big carne");
  if (modo === "exacta") {
    $("#prep-modo-hint").textContent = "Todas las bolsitas con 175 g de carne + 50 g de verdura; sobra algo.";
    if (!verduraIdeal && !carneIdeal) {
      html += linea("Usar carne", peso(r.carneUsada), "carne") + linea("Usar verdura", peso(r.verduraUsada), "verdura");
    }
    html += lineasRendimiento(r);
    if (!cuadra && r.limita === "carne") {
      html += linea("Sobra verdura", peso(r.sobraVerdura), "warn") +
        linea("Para usar toda la verdura, compra", `${peso(r.faltaComprar)} de carne`);
    } else if (!cuadra) {
      html += linea("Sobra carne", peso(r.sobraCarne), "warn") +
        linea("Para usar toda la carne, compra", `${peso(r.faltaComprar)} de verdura`);
    }
    if (!r.bolsitas) html += `<p class="warn">Sin ${carne ? "verdura" : "carne"} no se puede preparar.</p>`;
    html += botonRegistrar(r.bolsitas);
    if (r.bolsitas) uso = { carne: r.carneUsada, verdura: r.verduraUsada };
  } else {
    $("#prep-modo-hint").textContent = "Se usa toda la carne y toda la verdura; cada bolsita lleva un poco más o menos de lo ideal.";
    const a = mezclaAjustada(carne, verdura);
    const dif = a.difVerduraPct;
    html += linea("Usar carne", `${peso(carne)} <span class="muted">(toda)</span>`, "carne") +
      linea("Usar verdura", `${peso(verdura)} <span class="muted">(toda)</span>`, "verdura") +
      lineasRendimiento(a) +
      linea("Cada bolsita lleva", `${num(a.carneBolsita, 0)} g carne + ${num(a.verduraBolsita, 0)} g verdura`) +
      linea("Ideal por bolsita", `${num(carneBolsita, 0)} g + ${num(verduraBolsita, 0)} g`) +
      linea("Verdura por bolsita", `${num(Math.abs(dif), 0)} % ${dif < 0 ? "menos" : "más"} que lo ideal`, Math.abs(dif) > 15 ? "warn" : "");
    html += botonRegistrar(a.bolsitas);
    uso = { carne, verdura };
  }
  out.innerHTML = html;
  tandas();
  tandaSuelta();
}

// Paso 3: reparte lo que se va a usar en tandas del tamaño elegido.
function tandas() {
  const cant = leer($("#tan-cant"));
  try {
    localStorage.setItem(CLAVE_TANDA, JSON.stringify({ cantidad: $("#tan-cant").value, unidad: $("#tan-unidad").value, base: $("#tan-base").value }));
  } catch { /* idem */ }
  const out = $("#tan-res");
  if (!uso || !cant) { out.innerHTML = ""; return; }
  const t = planTandas(uso.carne, uso.verdura, aGramos(cant, $("#tan-unidad").value), $("#tan-base").value);
  if (!t) { out.innerHTML = ""; return; }
  const par = (x) => `<span class="carne-txt">${peso(x.carne)}</span> carne + <span class="verdura-txt">${peso(x.verdura)}</span> verdura`;
  let html = linea("Tandas", `${t.total} ${plural(t.total, "tanda", "tandas")}`, "big");
  if (t.llenas) {
    html += linea(t.llenas === 1 ? "Tanda 1" : `Tandas 1 a ${t.llenas}, cada una`, par(t.llena));
  }
  if (t.ultima) html += linea(`Tanda ${t.total} (la última, más chica)`, par(t.ultima));
  out.innerHTML = html;
}

// Paso 4: en esta tanda echo X de un ingrediente → cuánto va del otro.
function tandaSuelta() {
  const tipo = document.querySelector("input[name=pt-tipo]:checked").value;
  $("#pt-label").textContent = tipo === "carne" ? "Carne en esta tanda" : "Verdura en esta tanda";
  const out = $("#pt-res");
  const cant = leer($("#pt-cant"));
  if (!uso || !cant) { out.innerHTML = ""; return; }
  const t = parTanda(aGramos(cant, $("#pt-unidad").value), tipo, uso.carne / uso.verdura);
  out.innerHTML =
    (tipo === "carne"
      ? linea("Echa de verdura", peso(t.verdura), "big verdura")
      : linea("Echa de carne", peso(t.carne), "big carne")) +
    linea("Mezcla de la tanda", peso(t.total)) +
    linea("Salen", `${num(t.total / gramosBolsita, 1)} bolsitas`);
}

["#prep-carne", "#prep-verdura", "#prep-unidad"].forEach((s) => $(s).addEventListener("input", preparar));
document.querySelectorAll("input[name=prep-modo]").forEach((el) => el.addEventListener("change", preparar));
["#tan-cant", "#tan-unidad", "#tan-base"].forEach((s) => $(s).addEventListener("input", tandas));
["#pt-cant", "#pt-unidad"].forEach((s) => $(s).addEventListener("input", tandaSuelta));
document.querySelectorAll("input[name=pt-tipo]").forEach((el) => el.addEventListener("change", tandaSuelta));
// Pasa las bolsitas de la opción elegida al formulario de "Registrar preparación".
$("#prep-res").addEventListener("click", (ev) => {
  const b = ev.target.closest(".registrar");
  if (!b) return;
  $("#seg-bolsitas").value = b.dataset.bolsitas;
  $("#seg-fecha").value = hoyIso();
  estimadoQuedaban();
  $("#seguimiento").scrollIntoView({ behavior: "smooth" });
});

// ---- Planificar por días ----
function planificar() {
  const d = leer($("#dias-cant"));
  const out = $("#dias-res");
  if (!d) { out.innerHTML = ""; return; }
  const r = paraDias(d);
  out.innerHTML =
    linea("Carne", peso(r.carne), "big carne") +
    linea("Verdura", peso(r.verdura), "big verdura") +
    linea("Mezcla total", peso(r.total)) +
    linea("Bolsitas", num(r.bolsitas, 0));
}
$("#dias-cant").addEventListener("input", planificar);

// ---- ¿Cuántas bolsitas quedan? ----
function quedan() {
  const p = leer($("#q-prep"));
  const u = leer($("#q-usado")) ?? 0;
  const out = $("#q-res");
  if (!p) { out.innerHTML = ""; return; }
  const r = cuantoQueda(aGramos(p, $("#q-prep-unidad").value), aGramos(u, $("#q-usado-unidad").value));
  out.innerHTML = r.usadoDeMas
    ? '<p class="warn">Lo utilizado es más de lo que se preparó.</p>'
    : linea("Queda", peso(r.total)) + lineasRendimiento(r);
}
["#q-prep", "#q-prep-unidad", "#q-usado", "#q-usado-unidad"].forEach((s) => $(s).addEventListener("input", quedan));

// ---- Seguimiento de preparaciones (datos en la hoja de Google compartida: ver js/datos.js) ----
// Se muestra de inmediato la última copia de este dispositivo y luego se actualiza desde la hoja.
let registro = copiaRapida();
let ultimaCarga = 0;
const horaFmt = new Intl.DateTimeFormat("es-CR", { hour: "numeric", minute: "2-digit" });

function estadoDatos(texto, tipo = "") {
  const el = $("#seg-datos");
  el.textContent = texto;
  el.className = `hint small ${tipo}`;
}

async function recargar() {
  if (!compartido) {
    estadoDatos("Los datos se guardan solo en este dispositivo.");
    return;
  }
  estadoDatos("Actualizando desde la hoja…");
  try {
    registro = await cargar();
    ultimaCarga = Date.now();
    estadoDatos(`☁️ Datos compartidos · actualizados a las ${horaFmt.format(new Date())}`);
  } catch {
    estadoDatos("⚠️ Sin conexión con la hoja: se muestra la última copia guardada en este dispositivo.", "warn");
  }
  pintarSeguimiento();
  estimadoQuedaban();
}

// Agrega, corrige o borra en la hoja y vuelve a pintar con lo que devuelve.
// Mientras guarda, `boton` queda deshabilitado. Devuelve false si no se pudo.
async function guardar(accion, boton) {
  const texto = boton?.textContent;
  if (boton) { boton.disabled = true; boton.textContent = "Guardando…"; }
  try {
    registro = await enviar(accion);
    if (compartido) estadoDatos(`☁️ Guardado en la hoja a las ${horaFmt.format(new Date())}`);
    pintarSeguimiento();
    estimadoQuedaban();
    return true;
  } catch {
    return false;
  } finally {
    if (boton) { boton.disabled = false; boton.textContent = texto; }
  }
}
const SIN_GUARDAR = "No se pudo guardar en la hoja. Revisa la conexión a internet e inténtalo de nuevo.";

// Fecha local de hoy como "AAAA-MM-DD".
function hoyIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const fechaLarga = new Intl.DateTimeFormat("es-CR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fechaCorta = new Intl.DateTimeFormat("es-CR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fechaMedia = new Intl.DateTimeFormat("es-CR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fecha = (iso, fmt = fechaLarga) => fmt.format(new Date(iso + "T00:00:00Z"));

// "hoy", "mañana", "en 5 días", "hace 2 días".
function cuando(iso, hoy) {
  const d = diasEntre(hoy, iso);
  if (d === 0) return "hoy";
  if (d === 1) return "mañana";
  if (d > 1) return `en ${d} días`;
  return `hace ${-d} ${plural(-d, "día", "días")}`;
}

function paso(icono, titulo, cuerpo, clase = "") {
  return `<div class="paso ${clase}"><span class="ico" aria-hidden="true">${icono}</span>
    <div><strong>${titulo}</strong><div>${cuerpo}</div></div></div>`;
}

function pintarSeguimiento() {
  const hoy = hoyIso();
  const e = estadoPreparaciones(registro, hoy);
  const plan = $("#seg-plan");
  $("#seg-quedan").textContent = e ? e.quedanHoy : 0;
  if (!e) {
    $("#seg-dias").textContent = "Registra una preparación para ver las fechas.";
    plan.innerHTML = "";
  } else {
    const dias = e.quedanHoy / RACION.tomasDia;
    $("#seg-dias").innerHTML = e.quedanHoy
      ? `Alcanzan para <strong>${num(dias)} ${plural(dias, "día", "días")}</strong>, hasta el ${fecha(e.ultimoDia)}.`
      : "No quedan bolsitas: toca preparar.";
    let html = "";
    if (!e.quedanHoy) {
      html = paso("⚠️", "Ya se acabaron", "Registra la nueva preparación cuando la hagan.", "alerta");
    } else if (!e.proximaPreparacion) {
      html = paso("⚠️", `Preparar antes del ${fecha(e.ultimoDia)}`,
        "No queda ningún sábado antes de que se acaben.", "alerta");
    } else {
      // La próxima se calcula para mes y medio de comida (45 días = 90 bolsitas).
      const n = bolsitasPorPreparacion;
      const encargoPasado = diasEntre(hoy, e.encargarCarne) < 0;
      html =
        paso("🥩", `Encargar la carne: ${fecha(e.encargarCarne)}`,
          (encargoPasado ? "<span class=\"warn\">La fecha ya pasó: si todavía no la encargaron, háganlo cuanto antes.</span> "
            : `<span class="muted">${cuando(e.encargarCarne, hoy)}</span> · `) +
          `Para ${n} bolsitas (${DIAS_POR_PREPARACION} días): <strong>${peso(n * carneBolsita)} de carne</strong> y <strong>${peso(n * verduraBolsita)} de verdura</strong>.`,
          encargoPasado ? "alerta" : "") +
        paso("🍲", `Próxima preparación: ${fecha(e.proximaPreparacion)}`,
          `<span class="muted">${cuando(e.proximaPreparacion, hoy)}</span> · Ese día quedarán ` +
          `<strong>${e.quedanEseDia} ${plural(e.quedanEseDia, "bolsita", "bolsitas")}</strong> ` +
          `(${num(e.quedanEseDia / RACION.tomasDia)} ${plural(e.quedanEseDia / RACION.tomasDia, "día", "días")} de comida).`) +
        paso("📅", `Se acaban: ${fecha(sumarDias(e.ultimoDia, 1))}`,
          `El último día con comida es el ${fecha(e.ultimoDia)}.`);
    }
    plan.innerHTML = html;
  }

  const ul = $("#seg-registro");
  ul.innerHTML = "";
  const historial = historialPreparaciones(registro, hoy);
  if (!historial.length) ul.innerHTML = '<li class="muted">Sin preparaciones todavía.</li>';
  // La más reciente arriba.
  historial.reverse().forEach((h, k) => {
    const li = document.createElement("li");
    li.className = `prep ${h.estado.replace(" ", "-")}`;
    const n = historial.length - k;
    const original = registro[h.idx];
    // Nuevas + las que quedaban = total con el que arranca esta preparación.
    let cuenta = `<span class="in">${h.bolsitas} bolsitas</span>`;
    if (h.contadas || h.quedabanAntes) {
      cuenta = `${h.bolsitas} nuevas + ${h.quedabanAntes} que quedaban ` +
        `<span class="muted">(${h.contadas ? "contadas" : "estimado"})</span> = <span class="in">${h.total} bolsitas</span>`;
    }
    let rango = "Todavía no empieza.";
    if (h.desde) {
      const dias = diasEntre(h.desde, h.hasta) + 1;
      rango = `Alcanzan del <strong>${fecha(h.desde, fechaMedia)}</strong> al <strong>${fecha(h.hasta, fechaMedia)}</strong> ` +
        `<span class="muted">(${dias} ${plural(dias, "día", "días")}${h.estado === "en curso" ? ", estimado" : ""})</span>`;
    } else if (h.estado !== "en espera") {
      rango = "No había bolsitas.";
    }
    li.innerHTML = `<div class="prep-cab">
        <strong>#${n} · ${fecha(h.fecha, fechaCorta)}</strong>
        <span class="chip">${h.estado}</span>
      </div>
      <div>${cuenta}</div>
      <div>${rango}</div>
      ${h.estado === "en curso" ? `<div class="muted">Quedan hoy: <strong>${h.quedanHoy}</strong>.</div>` : ""}
      <div class="prep-editar" hidden>
        <label class="field">
          <span>Bolsitas que quedaban de antes (contadas)</span>
          <input type="text" inputmode="numeric" autocomplete="off" placeholder="Vacío = calcular solo">
        </label>
        <div class="actions">
          <button class="btn primary guardar" type="button">Guardar</button>
          <button class="btn cancelar" type="button">Cancelar</button>
        </div>
      </div>
      <p class="prep-error warn small" hidden></p>
      <div class="prep-acciones">
        <button class="link corregir" type="button">Corregir las que quedaban</button>
        <button class="link quitar" type="button">Borrar</button>
      </div>`;
    const editar = li.querySelector(".prep-editar");
    const campo = editar.querySelector("input");
    li.querySelector(".corregir").addEventListener("click", () => {
      campo.value = h.contadas ? h.quedabanAntes : "";
      editar.hidden = false;
      campo.focus();
    });
    editar.querySelector(".cancelar").addEventListener("click", () => { editar.hidden = true; });
    const error = li.querySelector(".prep-error");
    editar.querySelector(".guardar").addEventListener("click", async (ev) => {
      const texto = campo.value.trim();
      const q = texto === "" ? null : leer(campo);
      if (texto !== "" && q === null) {
        campo.classList.add("error");
        campo.focus();
        return;
      }
      if (!(await guardar({ accion: "corregir", id: original.id, quedaban: q === null ? null : Math.floor(q) }, ev.currentTarget))) {
        error.textContent = SIN_GUARDAR;
        error.hidden = false;
      }
    });
    li.querySelector(".quitar").addEventListener("click", async (ev) => {
      if (!confirm(`¿Borrar la preparación del ${fecha(h.fecha)} (${h.bolsitas} bolsitas)?`)) return;
      if (!(await guardar({ accion: "borrar", id: original.id }, ev.currentTarget))) {
        error.textContent = SIN_GUARDAR;
        error.hidden = false;
      }
    });
    ul.append(li);
  });
}

$("#seg-fecha").value = hoyIso();
// Aviso dentro de la página (no ventana emergente): en iPhone una alerta tapa el formulario.
function mensaje(texto, tipo, campo) {
  const m = $("#seg-msg");
  m.textContent = texto;
  m.className = `msg ${tipo}`;
  m.hidden = !texto;
  document.querySelectorAll("#seguimiento .error").forEach((el) => el.classList.remove("error"));
  if (campo) {
    campo.classList.add("error");
    campo.focus();
  }
}

// Cuántas quedarían de antes en la fecha elegida, según el cálculo (sin la preparación nueva).
function estimadoQuedaban() {
  const f = $("#seg-fecha").value;
  // Solo las preparaciones anteriores a esa fecha: lo que había antes de preparar.
  const e = f && estadoPreparaciones(registro.filter((x) => diasEntre(x.fecha, f) > 0), f);
  $("#seg-estimado").textContent = e
    ? `Según el cálculo, ese día quedarían ${e.quedanHoy} ${plural(e.quedanHoy, "bolsita", "bolsitas")} de antes. ` +
      "Si contaron otra cantidad, escríbela arriba; si coinciden, déjalo vacío."
    : "";
}
["#seg-fecha", "#seg-bolsitas", "#seg-quedaban"].forEach((s) => $(s).addEventListener("input", () => mensaje("")));
["input", "change"].forEach((ev) => $("#seg-fecha").addEventListener(ev, estimadoQuedaban));

$("#seg-registrar").addEventListener("click", async (ev) => {
  const f = $("#seg-fecha").value;
  const n = Math.floor(leer($("#seg-bolsitas")) ?? 0);
  const textoQuedaban = $("#seg-quedaban").value.trim();
  const q = textoQuedaban === "" ? null : leer($("#seg-quedaban"));
  if (!f) return mensaje("Elige la fecha de la preparación.", "warn", $("#seg-fecha"));
  if (n <= 0) return mensaje("Escribe cuántas bolsitas salieron (por ejemplo 90).", "warn", $("#seg-bolsitas"));
  if (textoQuedaban !== "" && q === null) {
    return mensaje("Las que quedaban tienen que ser un número (0 si no quedaba ninguna), o déjalo vacío.", "warn", $("#seg-quedaban"));
  }
  const quedaban = q === null ? null : Math.floor(q);
  if (!(await guardar({ accion: "agregar", fecha: f, bolsitas: n, quedaban }, ev.currentTarget))) {
    return mensaje(SIN_GUARDAR, "warn");
  }
  $("#seg-bolsitas").value = "";
  $("#seg-quedaban").value = "";
  mensaje(`✓ Registrada: ${fecha(f)}, ${n} ${plural(n, "bolsita", "bolsitas")}` +
    (quedaban !== null ? ` + ${quedaban} que quedaban (contadas).` : "."), "ok");
});
$("#seg-actualizar").addEventListener("click", recargar);
// Al volver a la app (por ejemplo, desde otra app en el iPhone), traer lo que hayan registrado otros.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && compartido && Date.now() - ultimaCarga > 30000) recargar();
});
pintarSeguimiento();
estimadoQuedaban();
recargar();

/**
 * @OnlyCurrentDoc
 * Limita el permiso a ESTA hoja: el script no puede ver ni tocar ninguna otra.
 */

// Guarda el registro de preparaciones de "Comidas de Apolo" en esta hoja de Google,
// para que todos los que abran la app vean los mismos datos.
//
// Se publica como "Aplicación web" (Implementar → Nueva implementación), con
// "Ejecutar como: Yo" y "Quién tiene acceso: Cualquier usuario". La URL que termina
// en /exec va en js/datos.js (API_URL).
//
// Hoja "Preparaciones", una fila por preparación:
//   id | fecha (AAAA-MM-DD) | bolsitas | quedaban (vacío = calcular solo) | creado

const HOJA = "Preparaciones";
const COLUMNAS = ["id", "fecha", "bolsitas", "quedaban", "creado"];

// Datos con los que arranca la hoja la primera vez (lo registrado hasta ahora).
const DATOS_INICIALES = [
  { fecha: "2026-10-10", bolsitas: 102, quedaban: "" },
  { fecha: "2026-11-28", bolsitas: 88, quedaban: 13 },
];

// GET: devuelve todas las preparaciones.
function doGet() {
  return respuesta({ ok: true, preparaciones: leer_() });
}

// POST (cuerpo JSON como texto plano):
//   { accion: "agregar",  fecha, bolsitas, quedaban? }
//   { accion: "corregir", id, quedaban }   (quedaban null = calcular solo)
//   { accion: "borrar",   id }
// Siempre devuelve la lista completa actualizada.
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // dos personas guardando a la vez no se pisan
  try {
    const p = JSON.parse(e.postData.contents);
    const hoja = hoja_();
    if (p.accion === "agregar") {
      const fecha = String(p.fecha || "");
      const bolsitas = Math.floor(Number(p.bolsitas));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !(bolsitas > 0)) throw new Error("Datos inválidos");
      hoja.appendRow([Utilities.getUuid(), fecha, bolsitas, cantidadOVacio_(p.quedaban), new Date()]);
    } else if (p.accion === "corregir") {
      hoja.getRange(fila_(hoja, p.id), 4).setValue(cantidadOVacio_(p.quedaban));
    } else if (p.accion === "borrar") {
      hoja.deleteRow(fila_(hoja, p.id));
    } else {
      throw new Error("Acción desconocida");
    }
    return respuesta({ ok: true, preparaciones: leer_() });
  } catch (err) {
    return respuesta({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// La hoja de datos; la crea (con encabezados y datos iniciales) si no existe.
function hoja_() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(HOJA);
  if (!hoja) {
    hoja = libro.insertSheet(HOJA);
    hoja.getRange("B:B").setNumberFormat("@"); // fecha como texto: que Sheets no la convierta
    hoja.appendRow(COLUMNAS);
    hoja.setFrozenRows(1);
    for (const d of DATOS_INICIALES) {
      hoja.appendRow([Utilities.getUuid(), d.fecha, d.bolsitas, d.quedaban, new Date()]);
    }
  }
  return hoja;
}

function leer_() {
  const hoja = hoja_();
  const filas = hoja.getDataRange().getValues().slice(1);
  const zona = Session.getScriptTimeZone();
  return filas
    .filter((f) => f[0] && f[1] && f[2] !== "")
    .map((f) => {
      // Si alguien editó la fecha a mano, Sheets pudo convertirla a fecha: se vuelve a texto.
      const esFecha = Object.prototype.toString.call(f[1]) === "[object Date]";
      const fecha = esFecha ? Utilities.formatDate(f[1], zona, "yyyy-MM-dd") : String(f[1]);
      const p = { id: String(f[0]), fecha: fecha, bolsitas: Number(f[2]) };
      if (f[3] !== "" && f[3] !== null) p.quedaban = Number(f[3]);
      return p;
    });
}

function fila_(hoja, id) {
  const ids = hoja.getRange(1, 1, hoja.getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  throw new Error("No se encontró esa preparación (¿la borró otra persona?)");
}

function cantidadOVacio_(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = Math.floor(Number(v));
  if (!(n >= 0)) throw new Error("Las que quedaban tienen que ser un número");
  return n;
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

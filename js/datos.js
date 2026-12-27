// Dónde se guarda el registro de preparaciones.
//
// Con API_URL (la aplicación web de Google Apps Script, ver google-apps-script/Code.gs)
// los datos viven en una hoja de Google y todos los que abren la app ven lo mismo; este
// navegador guarda solo una copia para mostrar algo si no hay conexión.
// Sin API_URL, todo queda en este navegador (como antes).
export const API_URL = "https://script.google.com/macros/s/AKfycbwCpI3KspaTkWAKRz_OL6awittXSsX3ll2-y2hzFp5pcJpWxNx8wmu7Pn6SLLSgZ_W4Rw/exec";

const CLAVE_LOCAL = "apolo.preparaciones.v1";
const CLAVE_COPIA = "apolo.preparaciones.copia.v1";
const REGISTRO_INICIAL = [
  { fecha: "2026-10-10", bolsitas: 102 },
  { fecha: "2026-11-28", bolsitas: 88, quedaban: 13 },
];

export const compartido = Boolean(API_URL);

const nuevoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const conIds = (lista) => lista.map((p) => (p.id ? p : { ...p, id: nuevoId() }));

function leerLocal(clave) {
  try {
    const v = JSON.parse(localStorage.getItem(clave));
    return Array.isArray(v) ? v : null;
  } catch {
    return null; // sin almacenamiento disponible
  }
}
function guardarLocal(clave, lista) {
  try { localStorage.setItem(clave, JSON.stringify(lista)); } catch { /* idem */ }
}

// Aplica una acción a una lista (lo mismo que hace el script de la hoja), sin mutarla.
export function aplicar(lista, accion) {
  const cantidad = (v) => (v === null || v === undefined || v === "" ? undefined : Math.floor(Number(v)));
  const sin = ({ quedaban, ...p }) => p;
  if (accion.accion === "agregar") {
    const p = { id: nuevoId(), fecha: accion.fecha, bolsitas: Math.floor(Number(accion.bolsitas)) };
    const q = cantidad(accion.quedaban);
    return [...lista, q === undefined ? p : { ...p, quedaban: q }];
  }
  if (accion.accion === "corregir") {
    const q = cantidad(accion.quedaban);
    return lista.map((p) => (p.id !== accion.id ? p : q === undefined ? sin(p) : { ...p, quedaban: q }));
  }
  if (accion.accion === "borrar") return lista.filter((p) => p.id !== accion.id);
  throw new Error("Acción desconocida");
}

// Sin hoja: la lista de este navegador, con ids estables mientras la página esté abierta
// (los registros guardados por versiones anteriores no tenían id).
let local = null;
function listaLocal() {
  if (!local) {
    local = conIds(leerLocal(CLAVE_LOCAL) ?? REGISTRO_INICIAL);
    guardarLocal(CLAVE_LOCAL, local);
  }
  return local;
}

// Lo que se puede mostrar de inmediato, antes de consultar la hoja.
export function copiaRapida() {
  return compartido ? conIds(leerLocal(CLAVE_COPIA) ?? REGISTRO_INICIAL) : listaLocal();
}

async function pedir(opciones) {
  const r = await fetch(API_URL, { redirect: "follow", cache: "no-store", ...opciones });
  if (!r.ok) throw new Error(`La hoja respondió ${r.status}`);
  const datos = await r.json();
  if (!datos.ok) throw new Error(datos.error || "Error en la hoja");
  guardarLocal(CLAVE_COPIA, datos.preparaciones);
  return datos.preparaciones;
}

// Registro completo y actualizado.
export async function cargar() {
  if (!compartido) return copiaRapida();
  return pedir({ method: "GET" });
}

// Agrega, corrige o borra; devuelve el registro completo ya actualizado.
export async function enviar(accion) {
  if (!compartido) {
    local = aplicar(listaLocal(), accion);
    guardarLocal(CLAVE_LOCAL, local);
    return local;
  }
  // text/plain: Apps Script no acepta la consulta previa (CORS) que haría application/json.
  return pedir({ method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(accion) });
}

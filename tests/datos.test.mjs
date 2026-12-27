// Pruebas de las acciones sobre el registro (las mismas que hace el script de la hoja).
// Correr con: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicar } from "../js/datos.js";

const base = [{ id: "a", fecha: "2026-10-10", bolsitas: 102 }, { id: "b", fecha: "2026-11-28", bolsitas: 88, quedaban: 13 }];

test("agregar: con y sin las que quedaban", () => {
  const l1 = aplicar(base, { accion: "agregar", fecha: "2027-01-16", bolsitas: 90, quedaban: null });
  assert.equal(l1.length, 3);
  assert.deepEqual({ ...l1[2], id: "x" }, { id: "x", fecha: "2027-01-16", bolsitas: 90 });
  const l2 = aplicar(base, { accion: "agregar", fecha: "2027-01-16", bolsitas: 90, quedaban: 5 });
  assert.equal(l2[2].quedaban, 5);
  assert.ok(l2[2].id && l2[2].id !== "a" && l2[2].id !== "b");
  assert.equal(base.length, 2); // no muta la lista original
});

test("corregir: pone o quita el conteo", () => {
  assert.equal(aplicar(base, { accion: "corregir", id: "a", quedaban: 7 })[0].quedaban, 7);
  assert.equal("quedaban" in aplicar(base, { accion: "corregir", id: "b", quedaban: null })[1], false);
});

test("borrar", () => {
  assert.deepEqual(aplicar(base, { accion: "borrar", id: "a" }).map((p) => p.id), ["b"]);
});

// Cálculos puros de la ración de Apolo (sin acceso al DOM), para poder probarlos aparte.
// Todas las cantidades se manejan en gramos.

// Ración diaria de Apolo. Si el veterinario cambia la dieta, se ajusta solo aquí.
export const RACION = {
  carneDia: 350, // g de carne por día
  verduraDia: 100, // g de verdura por día
  tomasDia: 2, // comidas (bolsitas) por día
};

export const totalDia = RACION.carneDia + RACION.verduraDia; // 450 g
export const gramosBolsita = totalDia / RACION.tomasDia; // 225 g
export const carneBolsita = RACION.carneDia / RACION.tomasDia; // 175 g
export const verduraBolsita = RACION.verduraDia / RACION.tomasDia; // 50 g
// Gramos de carne por cada gramo de verdura (3,5 : 1).
export const proporcion = RACION.carneDia / RACION.verduraDia;

// Cuánto rinde una mezcla de `total` gramos: bolsitas completas, lo que sobra y días.
export function rendimiento(total) {
  const bolsitas = Math.floor(total / gramosBolsita + 1e-9);
  return {
    total,
    bolsitas,
    restoGramos: Math.max(0, total - bolsitas * gramosBolsita),
    dias: total / totalDia,
  };
}

// Tengo `carne` gramos: cuánta verdura necesito para mantener la proporción.
export function desdeCarne(carne) {
  const verdura = carne / proporcion;
  return { carne, verdura, ...rendimiento(carne + verdura) };
}

// Tengo `verdura` gramos: cuánta carne necesito para mantener la proporción.
export function desdeVerdura(verdura) {
  const carne = verdura * proporcion;
  return { carne, verdura, ...rendimiento(carne + verdura) };
}

// Tengo carne y verdura: cuánto puedo preparar respetando la proporción, qué sobra
// y cuánto habría que comprar del ingrediente que limita para usar todo lo demás.
export function conLoQueTengo(carne, verdura) {
  const diasCarne = carne / RACION.carneDia;
  const diasVerdura = verdura / RACION.verduraDia;
  const dias = Math.min(diasCarne, diasVerdura);
  const carneUsada = dias * RACION.carneDia;
  const verduraUsada = dias * RACION.verduraDia;
  let limita = null;
  let faltaComprar = 0;
  if (diasCarne < diasVerdura) {
    limita = "carne";
    faltaComprar = verdura * proporcion - carne;
  } else if (diasVerdura < diasCarne) {
    limita = "verdura";
    faltaComprar = carne / proporcion - verdura;
  }
  return {
    carneUsada,
    verduraUsada,
    sobraCarne: carne - carneUsada,
    sobraVerdura: verdura - verduraUsada,
    limita,
    faltaComprar,
    ...rendimiento(carneUsada + verduraUsada),
  };
}

// Usar TODA la carne y TODA la verdura aunque no estén en la proporción ideal: la mezcla
// queda pareja (misma proporción en todas las bolsitas), lo más cercana posible a la ideal.
// Las bolsitas siguen siendo de `gramosBolsita`; lo que cambia es cuánto lleva cada una.
export function mezclaAjustada(carne, verdura) {
  const total = carne + verdura;
  const fraccionCarne = total ? carne / total : 0;
  const idealCarne = RACION.carneDia / totalDia;
  const r = {
    ...rendimiento(total),
    carne,
    verdura,
    carneBolsita: gramosBolsita * fraccionCarne,
    verduraBolsita: gramosBolsita * (1 - fraccionCarne),
    pctCarne: fraccionCarne * 100,
    pctVerdura: (1 - fraccionCarne) * 100,
    proporcion: verdura ? carne / verdura : Infinity,
    // Diferencia de verdura por bolsita contra la ideal, en % (negativo = menos verdura).
    difVerduraPct: ((1 - fraccionCarne) / (1 - idealCarne) - 1) * 100,
  };
  return r;
}

// Una tanda: echo `cantidad` gramos de `tipo` ("carne" o "verdura"); cuánto va del otro
// para mantener `razon` = gramos de carne por gramo de verdura (la ideal o la ajustada).
export function parTanda(cantidad, tipo, razon = proporcion) {
  const carne = tipo === "carne" ? cantidad : cantidad * razon;
  const verdura = tipo === "carne" ? cantidad / razon : cantidad;
  return { carne, verdura, total: carne + verdura };
}

// Cuánto se necesita para `dias` días de comida.
export function paraDias(dias) {
  return {
    carne: dias * RACION.carneDia,
    verdura: dias * RACION.verduraDia,
    total: dias * totalDia,
    bolsitas: dias * RACION.tomasDia,
  };
}

// Convierte una cantidad a gramos de mezcla según su unidad.
export function aGramos(cantidad, unidad) {
  switch (unidad) {
    case "kg":
      return cantidad * 1000;
    case "bolsitas":
      return cantidad * gramosBolsita;
    case "dias":
      return cantidad * totalDia;
    default:
      return cantidad; // "g"
  }
}

// Preparé `preparado` gramos de mezcla y se han usado `usado`: cuánto queda.
export function cuantoQueda(preparado, usado) {
  const queda = Math.max(0, preparado - usado);
  return { usadoDeMas: usado > preparado, ...rendimiento(queda) };
}

// Reparte `carne` y `verdura` (las que se van a usar, en su proporción) en tandas de
// `tamano` gramos, medidas en carne (`base` = "carne") o en mezcla total ("mezcla").
// Primero las tandas llenas y, si sobra, una última más chica. Todas con la misma
// proporción, así cada bolsita sale igual.
export function planTandas(carne, verdura, tamano, base = "carne") {
  if (!(carne > 0) || !(tamano > 0)) return null;
  const verduraPorCarne = verdura / carne;
  const carneTanda = base === "carne" ? tamano : tamano / (1 + verduraPorCarne);
  const llenas = Math.floor(carne / carneTanda + 1e-9);
  const restoCarne = carne - llenas * carneTanda;
  const tanda = (c) => ({ carne: c, verdura: c * verduraPorCarne, mezcla: c * (1 + verduraPorCarne) });
  return {
    llenas,
    llena: llenas ? tanda(carneTanda) : null,
    ultima: restoCarne > 1 ? tanda(restoCarne) : null, // menos de 1 g no cuenta como tanda
    total: llenas + (restoCarne > 1 ? 1 : 0),
  };
}

// ---- Calendario de preparaciones ----
// Fechas como texto "AAAA-MM-DD" (fecha local, sin hora), para evitar líos de zona horaria.

const DIA_MS = 86400000;
const aDia = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / DIA_MS;
};
const aIso = (dia) => new Date(dia * DIA_MS).toISOString().slice(0, 10);
export const sumarDias = (iso, n) => aIso(aDia(iso) + n);
export const diasEntre = (desde, hasta) => aDia(hasta) - aDia(desde);
// 0 = domingo … 6 = sábado.
export const diaSemana = (iso) => new Date(aDia(iso) * DIA_MS).getUTCDay();

export const SABADO = 6;
export const SEMANAS_ANTES_ENCARGO = 2; // la carne se encarga dos sábados antes de preparar
// Cada preparación se calcula para mes y medio de comida: 45 días = 90 bolsitas.
export const DIAS_POR_PREPARACION = 45;
export const bolsitasPorPreparacion = DIAS_POR_PREPARACION * RACION.tomasDia;

// Simula día a día el congelador a partir del registro de preparaciones
// ([{ fecha, bolsitas, quedaban? }]). Supuestos:
//  - el día de una preparación las bolsitas nuevas no se tocan (ese día Apolo come de lo
//    anterior) y desde el día siguiente come `RACION.tomasDia` por día;
//  - se come primero lo más viejo;
//  - lo que sobra de una preparación se suma a la siguiente. Si la preparación trae
//    `quedaban` (bolsitas contadas a mano al prepararla), ese número reemplaza al
//    estimado: sirve para cuando hubo bolsitas de más o algunos días comió otra cosa.
function simular(registro, hoy) {
  const orden = [...registro]
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => diasEntre(b.fecha, a.fecha) || a.i - b.i);
  if (!orden.length) return null;
  const lotes = orden.map((p) => ({
    fecha: p.fecha,
    bolsitas: p.bolsitas,
    contadas: Number.isFinite(p.quedaban),
    quedaban: p.quedaban,
    quedabanAntes: 0,
    desde: null,
    hasta: null,
    restan: p.bolsitas,
    quedanHoy: 0,
  }));
  const enCongelador = []; // del más viejo al más nuevo
  const sobrantes = []; // bolsitas contadas a mano: se anotan a la preparación anterior
  const stock = () => enCongelador.reduce((s, x) => s + x.restan, 0);
  const alInicio = new Map(); // bolsitas al empezar cada día, desde hoy en adelante
  let siguiente = 0;
  let quedanHoy = 0;
  let ultimoDia = null;
  let dia = lotes[0].fecha;
  for (let i = 0; i < 100000; i++) {
    if (diasEntre(hoy, dia) >= 0) alInicio.set(dia, stock());
    if (dia !== lotes[0].fecha) {
      if (enCongelador.length) ultimoDia = dia;
      let porComer = RACION.tomasDia;
      while (porComer > 0 && enCongelador.length) {
        const l = enCongelador[0];
        const de = l.padre === undefined ? l : l.padre;
        if (de) {
          if (!de.desde) de.desde = dia;
          de.hasta = dia;
        }
        const come = Math.min(porComer, l.restan);
        l.restan -= come;
        porComer -= come;
        if (l.restan === 0) enCongelador.shift();
      }
    }
    const primero = siguiente;
    while (siguiente < lotes.length && lotes[siguiente].fecha === dia) siguiente++;
    if (siguiente > primero) {
      const delDia = lotes.slice(primero, siguiente);
      const conteo = delDia.find((l) => l.contadas);
      if (conteo) {
        // Lo contado reemplaza a lo estimado.
        for (const l of enCongelador) l.restan = 0;
        enCongelador.length = 0;
        if (conteo.quedaban > 0) {
          const s = { restan: conteo.quedaban, padre: primero > 0 ? lotes[primero - 1] : null };
          sobrantes.push(s);
          enCongelador.push(s);
        }
      }
      for (const l of delDia) {
        l.quedabanAntes = stock();
        enCongelador.push(l);
      }
    }
    if (dia === hoy) {
      quedanHoy = stock();
      for (const l of lotes) l.quedanHoy = l.restan;
      for (const s of sobrantes) if (s.padre) s.padre.quedanHoy += s.restan;
    }
    if (siguiente === lotes.length && !enCongelador.length && diasEntre(hoy, dia) >= 0) break;
    dia = sumarDias(dia, 1);
  }
  return { lotes, quedanHoy, ultimoDia, alInicio };
}

// Estado del congelador para `hoy`:
//  - quedanHoy: bolsitas al cerrar el día de hoy.
//  - ultimoDia: último día en que todavía hay comida.
//  - proximaPreparacion: último sábado (desde hoy) antes de que se acaben, o null si
//    ya no queda ningún sábado a tiempo.
//  - quedanEseDia: bolsitas que habrá al empezar ese sábado.
//  - encargarCarne: dos sábados antes de la próxima preparación.
export function estadoPreparaciones(registro, hoy) {
  const sim = simular(registro, hoy);
  if (!sim) return null;
  const { lotes, quedanHoy, ultimoDia, alInicio } = sim;
  const r = {
    quedanHoy, ultimoDia, ultimaPreparacion: lotes[lotes.length - 1],
    proximaPreparacion: null, quedanEseDia: 0, encargarCarne: null,
  };
  if (!ultimoDia || diasEntre(hoy, ultimoDia) < 0) return r; // ya se acabaron

  // Último sábado ≤ último día con comida, sin pasar antes de hoy.
  const atras = (diaSemana(ultimoDia) - SABADO + 7) % 7;
  const sabado = sumarDias(ultimoDia, -atras);
  if (diasEntre(hoy, sabado) >= 0) {
    r.proximaPreparacion = sabado;
    r.quedanEseDia = alInicio.get(sabado) ?? 0;
    r.encargarCarne = sumarDias(sabado, -7 * SEMANAS_ANTES_ENCARGO);
  }
  return r;
}

// Historial: cada preparación con su propio rango de fechas, en orden de fecha:
//  - quedabanAntes: bolsitas que había de antes al prepararla (estimadas o, si
//    `contadas`, las que se contaron a mano).
//  - desde / hasta: primer y último día en que Apolo come de esa preparación
//    (si todavía no se acaba, `hasta` es la proyección).
//  - quedanHoy: bolsitas de esa preparación que quedan al cerrar `hoy`.
//  - estado: "terminada", "en curso" o "en espera" (todavía se come de la anterior).
export function historialPreparaciones(registro, hoy) {
  const sim = simular(registro, hoy);
  if (!sim) return [];
  return sim.lotes.map(({ restan, quedaban, ...l }) => {
    let estado = "en espera";
    if (l.hasta && diasEntre(hoy, l.hasta) < 0) estado = "terminada";
    else if (l.desde && diasEntre(l.desde, hoy) >= 0) estado = "en curso";
    // Si la fecha es futura, la preparación todavía no existe.
    if (diasEntre(hoy, l.fecha) > 0) l.quedanHoy = 0;
    return { ...l, estado };
  });
}

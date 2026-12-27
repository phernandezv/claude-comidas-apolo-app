# Comidas de Apolo

Página sencilla (HTML, CSS y JavaScript, sin dependencias) para llevar la preparación de la comida de Apolo, un Golden Retriever.

## Ración

- **Por día:** 350 g de carne + 100 g de verdura = 450 g.
- **Por comida:** 2 bolsitas al día de 225 g cada una (175 g de carne + 50 g de verdura).
- **Proporción:** 3,5 g de carne por cada gramo de verdura.

Si la dieta cambia, se ajusta en un solo lugar: `RACION` en `js/calc.js`.

## Qué hace

- **Convertidor carne ⇄ verdura:** "tengo X kg de carne, ¿cuánta verdura necesito?" (o al revés), y cuántas bolsitas y días rinde.
- **Preparar con lo que tengo** (en pasos, justo debajo del seguimiento): 1) los datos: la carne y la verdura que tienen en total (si se deja la verdura vacía, se calcula la ideal); 2) cómo mezclar: **usar todo** (proporción ajustada, todas las bolsitas iguales, cuánto lleva cada una frente a lo ideal) o **proporción exacta** (qué sobra y cuánto comprar para aprovecharlo); 3) **tamaño de las tandas** (en carne o en mezcla total, se recuerda): cuántas tandas salen y cuánta carne y verdura lleva cada una, con la proporción del paso 2; 4) **una tanda suelta**: "en esta tanda echo X de carne" → cuánta verdura va. Cada opción tiene su botón para registrarla como preparación.
- **¿Cuánto compro para varios días?:** carne, verdura y bolsitas para N días.
- **¿Cuántas bolsitas quedan?:** según la comida preparada y la utilizada (en bolsitas, días, kg o g).
- **Seguimiento de preparaciones:** registro con fecha y bolsitas que salieron. Calcula las bolsitas que quedan hoy (2 por día desde el día siguiente a cada preparación; lo que sobra se suma a la siguiente). Al registrar se puede poner, opcionalmente, **cuántas quedaban de antes, contadas a mano**: ese número reemplaza al estimado, para cuando hubo bolsitas de más o algunos días Apolo comió otra cosa, cuándo se acaban, la **próxima preparación** (el último sábado antes de que se acaben, con las bolsitas que quedarán ese día) y cuándo **encargar la carne** (dos sábados antes), con la carne y verdura para la próxima tanda: mes y medio de comida, 45 días = 90 bolsitas (15,75 kg de carne + 4,5 kg de verdura; se cambia en `DIAS_POR_PREPARACION`, `js/calc.js`). Cada preparación queda en un **historial**: bolsitas nuevas + las que quedaban (contadas o estimadas) = total, del día siguiente hasta que se acaba o llega la próxima preparación, y su estado (en curso, en espera o terminada). "Corregir las que quedaban" cambia el conteo de una preparación ya registrada; registrar una nueva no borra las anteriores. Arranca con la preparación del sábado 10 de octubre de 2026 (102 bolsitas). Se guarda en una **hoja de Google compartida** (ver abajo), así que todos los que abren la app ven los mismos datos; mientras no esté conectada, queda solo en el navegador de cada dispositivo.

- **Tema claro/oscuro:** claro por defecto. El botón del encabezado lo cambia y la elección se recuerda en cada dispositivo.

## En iPhone y iPad

Pensada primero para el celular: campos de 16 px (Safari no hace zoom al tocarlos), teclado numérico con coma decimal, márgenes que respetan el notch y botones grandes.

Para tenerla como app: en Safari, **Compartir → Agregar a pantalla de inicio**. Queda con el ícono de la huella y abre en Safari, así que comparte el conteo de bolsitas con el Safari de ese mismo equipo.

Safari borra los datos guardados de un sitio que no se abre en 7 días de uso del navegador. Si se usa a diario no pasa nada, pero tras una pausa larga el conteo puede volver a cero.

## Datos compartidos (Google Sheets)

El registro de preparaciones se guarda en una hoja de Google para que todos vean lo mismo. El tema, el tamaño de las tandas y la copia sin conexión siguen siendo por dispositivo.

Configuración (una sola vez):

1. Crear una hoja nueva en [sheets.new](https://sheets.new) (por ejemplo "Comidas de Apolo").
2. En la hoja: **Extensiones → Apps Script**. Borrar lo que haya y pegar todo el contenido de [`google-apps-script/Code.gs`](google-apps-script/Code.gs). Guardar (💾).
3. **Implementar → Nueva implementación**. En "Seleccionar tipo" (⚙️) elegir **Aplicación web**. "Ejecutar como": **Yo**. "Quién tiene acceso": **Cualquier usuario**. **Implementar**.
4. Autorizar el acceso con la cuenta de Google. Si aparece "Google no verificó esta app": **Configuración avanzada → Ir a … (no seguro)** → **Permitir** (es el script propio, que solo usa esta hoja).
5. Copiar la **URL de la aplicación web** (termina en `/exec`) y ponerla en `API_URL` de `js/datos.js`.

La primera vez que la app consulta la hoja se crea la pestaña "Preparaciones" con los datos registrados hasta ahora. Cada fila es una preparación (id, fecha, bolsitas, quedaban); se puede corregir a mano en la hoja.

Si se cambia `Code.gs`: **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar** (la URL no cambia).

La URL queda en el código de la página, que es público: alguien que la encuentre podría escribir en la hoja. Para estos datos el riesgo es bajo y cualquier cambio raro se ve en la hoja.

## Publicar en GitHub Pages

En el repositorio: **Settings → Pages → Build and deployment → Source: "Deploy from a branch"**, rama `main`, carpeta `/ (root)`. Queda en `https://phernandezv.github.io/claude-comidas-apolo-app/`.

## Desarrollo

Al publicar un cambio, subir la versión `?v=` en `index.html` (CSS y JS) y en el `import` de `js/app.js`: así Safari no mezcla archivos viejos guardados con los nuevos.

```bash
python3 -m http.server 8000      # abrir http://localhost:8000 (los módulos JS no cargan con file://)
node --test tests/*.test.mjs     # pruebas de los cálculos y de las acciones sobre el registro (Node 18+)
```

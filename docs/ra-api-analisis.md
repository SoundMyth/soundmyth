# Uso de la API de Resident Advisor (RA): análisis

Fecha: 27/11/2026. No es asesoramiento legal: es lo que hemos encontrado y cómo lo leemos. Antes de promocionar o ampliar el uso conviene que lo revise un abogado.

## 1. Cómo usamos RA hoy

- **Endpoint:** `https://ra.co/graphql`. Es el que usa la propia web de RA. No tiene documentación pública ni clave de acceso.
- **Cómo nos presentamos:** el código (`scraper/lib/ra.js`) envía cabeceras de navegador Chrome, con `Referer` y `Origin` de ra.co. No nos identificamos como BPM Radar.
- **Ritmo:** unos 900 ms entre peticiones de clubs. Hay reintentos con espera.
- **Para qué:** pasos 03, 06, 07, 08, 10 y 14 del pipeline semanal:
  - Eventos y carteles de festivales y de unos 185 clubs.
  - Verificar que un DJ existe en RA (descubrimiento de DJs).
  - Foto del artista, que mostramos enlazando a `static.ra.co` (no la copiamos).
  - Web oficial del artista, para buscar su foto.
- **Volumen actual:** unos 180 eventos de RA de 2.900. Si ampliamos a todas las ciudades pasaríamos a decenas de miles.

## 2. Qué dicen las condiciones de RA

Fuente: [ra.co/terms](https://ra.co/terms) (versión UK, la australiana no tiene cláusula de acceso automatizado). Citas literales:

- **4.4(a):** "you are not permitted to use, or cause others to use, any automated system or software to extract content or data from our Website for commercial purposes except where you or any applicable third party has entered into a written agreement with us that permits such activity".
- **4.4(f):** "you must not access our Website via a means we have not authorised in writing in advance, including automated devices, scripts, bots, spiders, crawlers or scrapers (except for standard search engine technologies)".
- **7.2:** solo se puede usar el contenido "for your own personal, non-commercial use".
- **7.1:** el uso de sus marcas está prohibido sin permiso escrito.
- **10.1:** los enlaces a RA solo se permiten con fines no comerciales.
- **4.5:** si se incumplen, RA puede cerrar el acceso de inmediato.
- No hay ninguna cláusula sobre una API y no dan un contacto para licencias. Solo figura el agente de propiedad intelectual: Resident Advisor Limited, Legal Department (IP Notification), Norway Wharf, 26 Hertford Road, Londres N1 5QT. Las consultas generales van a los datos de contacto del final de los términos.

## 3. Lo que dice robots.txt

Fuente: [ra.co/robots.txt](https://ra.co/robots.txt).

- No bloquea `/graphql` ni las páginas de eventos para ningún robot.
- Sí bloquea `/api/`, `/pro/`, `/user/`, `/my-tickets` y `/widget`.
- Veta por completo a robots comerciales (Ahrefs, MJ12bot y otros) y a robots de IA (GPTBot, ClaudeBot, CCBot, PerplexityBot y otros).
- Esto es una señal técnica, no el contrato. Los términos mandan, y los términos prohíben el uso comercial automatizado.

## 4. Qué hace el mercado

- No hemos encontrado ninguna API oficial pública de RA para terceros.
- Existen muchos scrapers de pago en Apify que leen el mismo endpoint de GraphQL, sin clave. Que existan no significa que estén permitidos: ellos mismos dejan la responsabilidad al usuario.

## 5. Riesgos

| Riesgo | Cómo lo vemos |
|---|---|
| **Contractual** | Hoy somos gratis y sin empresa, pero la intención es promocionar y crecer. Un uso "comercial" sin acuerdo escrito choca con 4.4(a). Si hay monetización (anuncios, afiliación, patrocinio), el riesgo sube. |
| **Bloqueo técnico** | RA ya limita las peticiones (el código lo detecta: responde 200 con resultados vacíos). Puede cambiar el endpoint o bloquear la IP sin avisar, y entonces la app pierde la mayor fuente de clubs. |
| **Volumen** | Pasar de 180 a decenas de miles de eventos multiplica la visibilidad y las peticiones. |
| **Cabeceras de navegador** | Presentarnos como Chrome en vez de como BPM Radar es lo que más cuesta defender si hay un conflicto. |
| **Fotos** | Mostramos fotos hospedadas por RA. Es contenido protegido y depende de que su servidor siga sirviéndolo. |
| **Derecho de bases de datos (UE)** | La UE protege la extracción sustancial de una base de datos. No sabemos cómo se aplicaría aquí. Es un punto para el abogado. |

Las demás fuentes (Songkick, Bandsintown, Deezer, Wikipedia) tienen sus propias condiciones y no las hemos revisado en este análisis.

## 6. Opciones

1. **Pedir permiso a RA por escrito**, explicando que enlazaríamos cada evento a su página y les llevaríamos tráfico. Es lo más limpio y lo que piden los términos. Puede tardar o no responder.
2. **Reducir la dependencia:** guardar solo hechos (nombre, fecha, lugar y cartel), enlazar siempre a RA, no copiar flyers ni fotos, y volver a otras fuentes si RA cierra.
3. **Fuentes con licencia o API oficial** para completar: Ticketmaster (API de descubrimiento), Dice, Shotgun, Eventbrite, la API oficial de Bandsintown (por artista, con aprobación) y la de Songkick (de pago). Cubren distintos mercados y casi nunca son electrónica de club.
4. **Datos aportados por organizadores y clubs:** que ellos suban sus eventos o compartan un feed. Es lento, pero propio.
5. **Seguir como estamos** con un perfil bajo y sin monetizar. Es la opción de menor esfuerzo y de mayor riesgo si el proyecto crece.

## 7. Recomendación

1. **Antes de promocionar la web o ampliar a todas las ciudades**, contactar a RA y pedir permiso o un acuerdo. Mientras tanto, no ampliar más allá de lo que hacemos hoy.
2. Identificarnos con un User-Agent propio (`BPMRadar/1.0 (+https://bpmradar.com)`) y respetar un ritmo bajo y fijo. Hoy solo lo usamos en la consulta a Wikipedia; todas las peticiones a RA (`ra.js` y el paso 14) siguen con cabeceras de Chrome.
3. Construir la carga de eventos para que **no dependa de una sola fuente**: que el sistema siga entero si RA desaparece.
4. Consultar a un abogado antes de monetizar.
5. Buscar la fuente alternativa más útil para clubs (Dice o Shotgun, según ciudades) y estudiar sus condiciones.

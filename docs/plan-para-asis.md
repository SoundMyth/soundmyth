# BPM Radar: plan para hablar con Asis

27 de noviembre de 2026. Resumen sencillo de dónde estamos, qué nos diferencia y qué proponemos hacer.

## 1. Dónde estamos

- La web está en producción en **bpmradar.com** (antes SoundMyth), con el rebrand aplicado y el login por email funcionando.
- Hoy mostramos unos **2.900 eventos**, casi todos giras de DJs grandes y festivales.
- Hemos importado el Excel de Asis: ranking nuevo, Top 100 renovado y 4 artistas nuevos. Hay **20 artistas del Excel sin estilo** que Asis debe confirmar (fichero listo para WhatsApp).
- Más del 90 % de los DJs tiene foto (los nuevos que descubre el scrape semanal tardan en tenerla).
- Páginas legales (`/privacy`, `/terms`) y analítica sin cookies, listas pero **con huecos**: nombre del responsable, email de contacto y región de Supabase.

## 2. El problema grave: nos faltan los clubs

Resident Advisor (RA) lista, solo en Madrid, **330 eventos en 4 meses**; nosotros, 10. En Barcelona, 499 frente a 8. En el mundo hay más de **10.000 al mes**. Nos faltan casi todos los clubs y las noches locales, que es de lo que vive una escena. Lo que cubrimos hoy son giras de DJs grandes y festivales.

Las otras fuentes (Songkick, Bandsintown, webs de festivales) sí aportan algo: giras en arenas y estadios y festivales con venta propia. En Madrid y Barcelona, RA ya tiene casi todo lo nuestro salvo esos conciertos grandes.

## 3. ¿Qué nos hace distintos de RA?

RA ya es la referencia en clubs. Si solo copiamos sus eventos, somos un RA más pequeño. Nuestro valor puede ser:

1. **Todo en un sitio:** clubs (RA), giras grandes y festivales, limpio y sin duplicados.
2. **Seguir a tus DJs y ciudades:** feed personalizado y, sobre todo, **avisos por email** cuando un DJ que sigues anuncie fecha en tu ciudad o en una que visitas.
3. **Pensado para viajar:** país → ciudad → eventos, y carteles de festivales.
4. **Foco en EDM** con el ranking de DJ Mag, 16 estilos, fotos verificadas, móvil primero.

Lo que no deberíamos intentar: vender entradas, reseñas o comunidad. Ahí RA gana.

## 4. Riesgo con RA

Hoy leemos los datos de RA con una vía no oficial (su API interna, sin clave). Sus condiciones **prohíben extraer datos de forma automática con fines comerciales sin acuerdo escrito**, y no tienen API pública. Si crecemos o monetizamos, es un riesgo real: pueden pedirnos que paremos o bloquearnos. Detalle en `docs/ra-api-analisis.md`.

## 5. Líneas de trabajo propuestas

| Línea | Qué es | Esfuerzo orientativo |
|---|---|---|
| **A. Cobertura** | Traer los eventos de RA ciudad por ciudad y cambiar la app para cargar solo la ciudad y el país elegidos (con 40.000 eventos no puede cargarlo todo). | Grande (varios días) |
| **B. Lo diferencial** | Seguir DJs y ciudades, avisos por email, página de cada DJ con todas sus fechas. | Mediano |
| **C. Legal y RA** | Rellenar los datos legales; pedir permiso a RA; revisar con un abogado antes de monetizar. | Pequeño (pero depende de terceros) |
| **D. Lanzamiento** | Activar la analítica, SEO básico, Instagram y reels, newsletter. | Mediano, continuo |

## 6. Orden recomendado

1. **Ahora:** cerrar lo legal (huecos amarillos) y activar la analítica. Ambos desbloquean la promoción.
2. **En paralelo:** contactar a RA para pedir permiso y mientras tanto **no ampliar** su uso más allá de hoy.
3. **Después, en este orden:** rediseñar la carga por ciudad (A1), traer RA solo para España y medir (A2), y construir los avisos por email (B).
4. **Más tarde:** abrir al resto del mundo, con otras fuentes con licencia para no depender de una sola.

## 7. Decisiones que necesitamos de Asis y de ti

- ¿Quién figura como **responsable** legal hoy (nombre) y qué **email de contacto** público usamos? Propuesta: un alias tipo `privacy@bpmradar.com` que reenvíe a un correo vuestro.
- ¿Creamos una **empresa** antes de promocionar o monetizar?
- ¿Contactamos a **RA** nosotros o lo hace alguien con más contactos en la escena?
- ¿Priorizamos **cobertura de clubs** (A) o **avisos y seguir DJs** (B) primero?
- Asis: confirmar el **estilo de los 20 artistas** pendientes.
- Qué newsletter y qué redes queréis activar, y con qué mensaje.

## 8. Lo que ya está arreglado en estos días

Tomorrowland sale como un solo festival (en el próximo scrape), foto de Padre Guilherme, portadas de álbum fuera de las fotos, fotos de DJs corregidas, rebrand completo, legal y analítica preparados.

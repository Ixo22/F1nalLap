<h1 align="center">🏁 F1nalLap</h1>

<p align="center">
  App full stack de Fórmula 1: API REST en <strong>Java 21 y Spring Boot</strong> sobre <strong>PostgreSQL</strong>, con front en <strong>Angular</strong>.
</p>

<p align="center">
  <a href="https://github.com/Ixo22/F1nalLap/actions/workflows/ci.yml"><img src="https://github.com/Ixo22/F1nalLap/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://f1nallap.netlify.app"><strong>Demo</strong></a> ·
  <a href="https://f1nallap-api.onrender.com/swagger-ui.html"><strong>API (Swagger)</strong></a> ·
  <a href="https://www.alberto-garcia.dev/proyectos/f1nallap"><strong>Caso de estudio</strong></a> ·
  <a href="#in-english"><strong>English</strong></a>
</p>

> La API está en el plan gratuito de Render y se duerme sin tráfico: la primera petición puede tardar cerca de un minuto.

## Qué es

Clasificaciones, calendario, resultados y comparativas de cualquier temporada desde 1950, y un simulador de estrategias de neumáticos.

Empezó como mi Trabajo de Fin de Grado: una app en Angular que llamaba directamente a una API externa. Después le añadí un backend propio. Ahora el front solo habla con mi API, y los datos y el simulador viven en el servidor.

## Arquitectura

```mermaid
flowchart LR
  J[API pública de Jolpica] -->|ingesta| B[API REST<br/>Java 21 · Spring Boot]
  B <--> P[(PostgreSQL)]
  F[Front<br/>Angular 19] -->|HTTP/JSON| B
```

| Carpeta                    | Qué contiene                                                              |
| -------------------------- | ------------------------------------------------------------------------- |
| [`backend/`](./backend)    | API REST, ingesta de datos, simulador y migraciones                       |
| [`F1nalLap/`](./F1nalLap)  | Front en Angular ([documentación del front](./F1nalLap/README.md))        |
| [`doc/`](./doc)            | Memoria y anexos del Trabajo de Fin de Grado (versión inicial, sin backend) |

### Decisiones del backend

- **Ingesta desde Jolpica** con paginación, control de ritmo y reintentos con backoff ante respuestas 429 y 5xx. Una temporada se carga la primera vez que alguien la pide, y la actual se refresca cada lunes.
- **Escritura idempotente**: cada temporada se guarda en una sola transacción, así que repetir la carga no duplica datos. Si la fuente externa falla, se sirve lo último guardado.
- **Caché HTTP por temporada**: 7 días para las terminadas, que ya no cambian, y 10 minutos para la actual.
- **Simulador determinista**: genera estrategias de 2 y 3 stints (1 o 2 paradas), modela la degradación por compuesto y fase, y usa semilla. La misma entrada da el mismo resultado, y por eso se puede testear.
- **Errores en formato `ProblemDetail`**, documentación con OpenAPI y esquema versionado con Flyway.

## Ponerlo en marcha

Backend (hace falta Docker, y JDK 21 para el segundo y el tercer comando):

```bash
cd backend
docker compose up --build   # API + PostgreSQL en http://localhost:8080
./mvnw spring-boot:run      # alternativa: la API desde el IDE o la terminal, con PostgreSQL en Docker
./mvnw verify               # tests
```

Front (Node.js 20 o superior), en http://localhost:4200:

```bash
cd F1nalLap
npm install
npm start
```

## Tests y CI

- **Backend, 26 tests**: JUnit, Testcontainers contra un PostgreSQL real y WireMock para simular la API externa, errores incluidos.
- **Front, 51 tests**: Jasmine y Karma.
- **GitHub Actions** ejecuta los tests en cada push y pull request a `main`. Render y Netlify despliegan desde `main`.

## Cómo está hecho

El backend lo construí con Claude Code como asistente: la arquitectura es mía y revisé cada cambio.

## Contacto

Alberto García Alcolado · [alberto-garcia.dev](https://www.alberto-garcia.dev) · [LinkedIn](https://www.linkedin.com/in/aalbeerto/) · [aga.alberto.st@gmail.com](mailto:aga.alberto.st@gmail.com)

---

## In English

F1nalLap is a full-stack Formula 1 app: a **Java 21 and Spring Boot** REST API on **PostgreSQL**, with an **Angular** front end. It serves standings, calendars, results and comparisons for any season since 1950, plus a tyre-strategy simulator.

It started as my final degree project, an Angular app calling an external API directly. I later added my own backend, so the front end now only talks to my API.

- **Ingestion** from Jolpica with pagination, rate control and retries with backoff. Each season is written in a single transaction, so re-running it never duplicates data.
- **Deterministic simulator**: one- and two-stop strategies, seeded, so the same input always gives the same result.
- **Tests**: 26 on the back end (JUnit, Testcontainers with a real PostgreSQL, WireMock) and 51 on the front end, with CI on GitHub Actions.

I built the backend with Claude Code as an assistant: the architecture is mine and I reviewed every change.

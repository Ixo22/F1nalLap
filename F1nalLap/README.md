# F1nalLap — documentación del front

Aplicación Angular que consume la [API propia de F1nalLap](../backend) (Java 21 y Spring Boot) para mostrar clasificaciones, calendario, resultados y comparativas, además del simulador de estrategias de neumáticos. El front no llama a ninguna API de datos externa. La visión general del proyecto está en el [README de la raíz](../README.md).

## Requisitos

- Node.js 20+ y npm.
- Angular CLI (`npm install -g @angular/cli`), opcional si usas `npx`.

## Puesta en marcha

```bash
npm install
npm start        # ng serve, http://localhost:4200
```

En desarrollo, el front espera la API en `http://localhost:8080`. Para levantarla con su base de datos:

```bash
cd ../backend
docker compose up --build
```

## Arquitectura

- **Componentes de página** (`src/app/pages/`): standalone, uno por ruta (`home`, `temp-actual`, `last-temps`, `memorable-temps`, `circuits`, `ranking`, `comparar`). Lazy-loaded desde `app.routes.ts`.
- **`F1ApiService`** (`src/app/services/f1-api.service.ts`): cliente de la API para clasificaciones, calendario, resultados y circuitos. Traduce sus respuestas a los modelos que usan los componentes y, si hay un error de red, devuelve una lista vacía en vez de propagar la excepción.
- **`EstrategiasService`** (`src/app/services/strategies.service.ts`): cliente del simulador. El cálculo se hace en el backend.
- **Modelos** (`src/app/models/`): respuestas de la API (`api.models.ts`) y tipos que usan las vistas (`f1-api.models.ts`, `estrategia.models.ts`, `circuit.models.ts`, `dialog.models.ts`).
- **`latestSeason()`** (`src/app/utils/season.ts`): temporada que se muestra por defecto. Hasta abril es la del año anterior, porque la nueva acaba de empezar.
- **`src/environments/`**: `environment.ts` (desarrollo) y `environment.prod.ts` (producción, activado vía `fileReplacements` en `angular.json`). Ahí vive `apiBaseUrl`, la única configuración de entorno del proyecto.

## De dónde salen los datos

El backend los descarga de [Jolpica](https://api.jolpi.ca/ergast/), los guarda en PostgreSQL y los sirve con caché HTTP: 7 días para las temporadas terminadas y 10 minutos para la actual. Si Jolpica falla, la API sigue sirviendo lo último guardado.

Las fotos de pilotos, los logos y algunas imágenes sí se cargan desde sitios externos. Si un piloto no tiene foto publicada, la clasificación muestra sus iniciales.

## Scripts disponibles

| Comando         | Qué hace                                         |
| --------------- | ------------------------------------------------ |
| `npm start`     | Servidor de desarrollo (`ng serve`)              |
| `npm run build` | Build de producción en `dist/f1nal-lap`          |
| `npm test`      | Tests unitarios con Karma/Jasmine                |
| `npm run lint`  | ESLint (`@angular-eslint`) sobre `.ts` y `.html` |

Para cobertura de tests: `ng test --code-coverage` (reporte HTML en `coverage/f1nal-lap/`). El umbral mínimo configurado en `karma.conf.js` es 70% de statements/lines, 60% de funciones y 50% de ramas — `ng test` falla si no se cumple.

## Calidad de código

- **ESLint + Prettier**: configurados en `eslint.config.js` / `.prettierrc.json`.
- **Husky + lint-staged**: hook de pre-commit que corre `eslint --fix` y `prettier --write` sobre los ficheros en stage. El hook vive en `.husky/` en la raíz del repositorio (el proyecto Angular está en un subdirectorio), y se instala automáticamente al hacer `npm install` (script `prepare`).

## CI

`.github/workflows/ci.yml` corre en cada push y pull request a `main`. Si cambia el front: instalación, lint, tests con cobertura y build de producción. Si cambia el backend: `./mvnw verify`.

## Despliegue

Netlify construye con `ng build --configuration production` y publica `dist/f1nal-lap/browser` (ver `netlify.toml`). No usa SSR: es una SPA estática.

## Simulador de estrategias

La pantalla del simulador llama a tres endpoints de `/api/v1/circuits/{circuito}`:

- `GET /strategies/best`: las 3 mejores estrategias. El backend genera las combinaciones válidas de 2 y 3 stints, con al menos dos compuestos distintos, y las ordena por tiempo total simulado.
- `POST /strategies/simulate`: tiempo total de una estrategia definida por el usuario, con penalización si un stint supera la vida útil del neumático.
- `GET /degradation`: degradación vuelta a vuelta de un stint, para la gráfica.

Los valores de vida útil y degradación son estimaciones manuales, no datos reales de neumáticos. Están en [`application.yml`](../backend/src/main/resources/application.yml), bajo `strategy`.

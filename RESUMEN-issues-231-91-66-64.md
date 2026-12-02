# Resumen del trabajo — issues #231, #91, #66 y #64

Fecha: 2026-12-01 · Repositorio: `hexablock-client` · Base de todas las ramas:
`origin/main` en `868e5b9`.

Cada issue se hizo **por separado**, en su propia rama y su propio
`git worktree`, siguiendo el harness (gate 1 → 4) con tu aprobación previa.
**No hice merge ni abrí PR**: las ramas están en local (ver §6 para recogerlas).

| Issue | Rama | Commits | Tests (app) | Cobertura domain + application |
|---|---|---|---|---|
| #231 Logout RN-42 | `feat/231-logout-erases-account-data` | 4 | 653 / 653 | 97 % líneas |
| #91 Refrescar contenido | `feat/91-refresh-content` | 6 | 661 / 661 | 97,5 % líneas |
| #66 Español / inglés | `feat/66-language-switch` | 5 | 648 / 648 | 97,4 % líneas |
| #64 Guía 5.ª variante | `docs/64-fifth-variant-guide` | 4 | — (solo docs) | — |

En las tres ramas con código: `tsc` estricto, ESLint sin warnings y Prettier
pasan. **Cada commit** compila y pasa los tests por sí solo (lo comprobé
commit a commit, porque usáis *rebase and merge*). Hice pruebas de mutación
sobre las reglas clave: los tests detectan cada mutante. En el gate 4, un
agente `review` independiente (solo lectura, contexto limpio) revisó cada
rama; apliqué sus hallazgos en un commit `fix(...): apply the gate 4 review`
separado y los que necesitan tu decisión están en §5.

Commits firmados como `Ronald Gómez <…PepeTza@users.noreply.github.com>` con
el footer `AI-Assisted: Claude Code (claude-opus-5-5)`. Cada rama tiene su
fila en `harness/phase-log.md` y su entrada en `AI_USAGE.md`.

---

## 1. #231 — Cerrar sesión enviando lo pendiente y borrando los datos de la cuenta (RN-42)

### Qué hice

- **Puerto nuevo `IAccountLocalData`** (`src/application/ports/account-local-data.ts`):
  `countUnsent(userId)` y `erase(userId)`. Lo implementan los almacenes que
  guardan datos de la cuenta: `SqlitePendingScoreStore`,
  `SqlitePendingProgressSyncStore` y `SqliteProgressRepository` (y el
  `InMemoryPendingScoreStore`).
- **`LogoutUseCase` reescrito** (`src/application/use-cases/logout.ts`),
  comando `{ confirmDataLoss }`, resultado
  `logged-out | confirmation-required (unsent)`:
  1. Si hay sesión, ejecuta los envíos pendientes (`sendQueued`: puntuaciones
     y **un** intento de sync de progreso).
  2. Cuenta lo que sigue sin enviar preguntando a cada `IAccountLocalData`.
  3. Si queda algo y no hay confirmación → devuelve `confirmation-required`
     **sin borrar nada** (CU-11 A3).
  4. Si no, cada almacén borra los datos de esa cuenta y **la sesión se
     borra al final**.
- **Presenter y pantalla**: `AccountPresenter.logout()` /
  `confirmLogout()` devuelven `done | confirm | failed`; `AccountScreen`
  muestra el aviso con "Log out anyway" / "Cancel" y un mensaje si falla.
- **Composition root**: el logout usa `syncProgressOnce` (la misma instancia
  de `SyncProgressUseCase` con logging y exception handling, **sin** el
  aspecto de reintentos).

### Por qué así

- **OCP/ISP**: el use case no conoce las tablas; solo habla con una lista de
  `IAccountLocalData`. Cuando llegue HU34 (partidas suspendidas), se añade
  un almacén más a la lista en el composition root sin tocar el use case.
  Es el mismo patrón que ya usáis (un adaptador implementando varios puertos,
  como el session store con `ISessionProvider`).
- **Contar desde los almacenes y no desde los reportes de envío**: si un envío
  falla de forma inesperada (`Left`), se trata como "offline" y se pide
  confirmación; nunca se pierde nada sin avisar.
- **Sin reintentos al cerrar sesión**: el aspecto de retry espera ~1 minuto
  (2+4+8+16+32 s); el jugador estaría bloqueado. Hay un test de integración
  que lo verifica (offline → `confirm` sin ninguna espera).
- **Sesión al final**: si borrar falla, el jugador sigue logueado y puede
  reintentar; nunca queda un invitado con datos de la cuenta anterior.

### Tests

Use case (con los use cases **reales** de envío y fakes solo en los puertos,
vía un nuevo `LogoutScenarioBuilder` en `test/builders/`, para no acoplar el
test a la estructura): online envía antes de borrar; no queda nada de la
cuenta; offline pide confirmación y no borra; offline confirmado borra;
offline sin nada pendiente no pregunta; envío que falla pide confirmación;
respeta las puntuaciones de otra cuenta; invitado; fallo al borrar mantiene
la sesión. Más tests de presenter, de los tres adaptadores SQLite y dos de
integración en el composition root.

### Implicaciones

- **Todo el progreso local se borra** al cerrar sesión, porque la tabla
  `progress` no tiene dueño: se apoya en que el progreso de invitado se
  fusiona con la cuenta al iniciar sesión (CU-12 A3). Si algún día el
  progreso se guarda por cuenta, `SqliteProgressRepository.erase` debe
  filtrar por `userId`.
- Las entradas de sync de *otra* cuenta que quedaran en el teléfono pierden
  su progreso y se descartan en su siguiente sync (documentado en CU-11).
- Los textos nuevos (aviso, "Log out anyway") están en inglés; si se integra
  también #66 hay que moverlos al catálogo (ver §5).
- Partidas suspendidas (HU34): fuera de alcance, no existen todavía.

---

## 2. #91 — Refrescar niveles y configuración de semilla desde el servidor (CU-15)

### Qué hice

- **Use case `RefreshContentUseCase`** (`src/application/use-cases/refresh-content.ts`):
  para cada variante con niveles pide **solo los niveles después del último
  descargado** (`after`), construye cada uno con `LevelBuilder`, lo valida con
  el `ILevelValidator` de su variante y guarda los válidos. **El primer nivel
  inválido corta la serie**: se guardan solo los anteriores (A2). Un nivel de
  otro juego, fuera de orden, mal formado o de una variante sin validador
  también corta. Para cada variante con semilla reemplaza la configuración
  guardada. Sin red no cambia nada (A1). Publica `ContentRefreshed` solo si
  algo cambió (paso 6).
- **Qué variantes refrescar sale de las factorías** (`usesLevels`,
  `usesSeed`): una variante nueva se refresca sin tocar el use case (OCP).
- **Puertos nuevos**: `ILevelCatalogApi` (remoto), `ILevelStore` (local),
  `ISeedConfigApi` (remoto), `ISeedConfigStore` (local). Separados por ISP:
  leer para jugar y escribir al refrescar son responsabilidades distintas.
- **Adaptadores**: `HttpLevelCatalogApi` (`GET /levels/{gameId}?after=`),
  `HttpSeedConfigReader.fetch` (configuración completa de una variante),
  `SqliteLevelStore` y `SqliteSeedConfigStore` (**migración SQLite 3**:
  tablas `levels` y `seed_configs`), `CombinedLevelRepository` (**Composite**:
  niveles incluidos en la app + descargados; un nivel por `order`, gana el
  descargado).
- **Composition root**: el refresco corre al abrir la app (con logging y
  exception handling); **las partidas leen la semilla de la copia local**
  (CU-01 paso 4), ya no consultan el servidor al empezar.
  `LevelSelectionScreen` se recarga con `ContentRefreshed` (Observer, vía
  `AppServices.onContentRefreshed`).

### Por qué así

- El API devuelve JSON crudo (`unknown`) y el use case es quien construye y
  valida: así lo pide D-16 (el juego revalida todo nivel descargado) y el
  adaptador HTTP no conoce reglas de juego.
- `after` sale de los niveles **descargados**, no de los incluidos: así los
  fixtures de demo actuales (`order: 1`) no ocultan el nivel 1 real del
  servidor; las copias incluidas se descargan una vez más y se listan una
  sola vez.
- Leer la semilla en local hace que empezar partida no espere a la red
  (RNF: el juego funciona offline).

### Tests

Use case con `ContentRefreshBuilder`: pide solo después del último guardado;
guarda los válidos; corta en el inválido; corta en el mal formado; corta en
el fuera de orden; sin validador no guarda; sin red mantiene lo guardado;
reemplaza la semilla; cada variante pide solo lo que usa; anuncia
`ContentRefreshed`; no anuncia si la semilla no cambió. Más tests de los
adaptadores HTTP y SQLite, del Composite y uno de integración (abrir la app
descarga un nivel y aparece en la selección).

### Implicaciones

- **⚠ Hoy no se guarda ningún nivel en la app real**: aún no existen los
  validadores de variante (#72 Fit, #89 Sort), así que el composition root
  tiene el mapa `LEVEL_VALIDATORS` vacío y todo nivel descargado se rechaza
  y se registra en el log. Elegí **fallar cerrado** (D-16: no guardar nada
  sin validar). Añadir un validador es una línea en ese mapa. El revisor lo
  marcó como decisión tuya (ver §5).
- La primera partida tras instalar, antes de cualquier refresco, juega con
  semilla aleatoria (comportamiento por defecto de RN-05).
- `HttpSeedConfigReader.findSeedConfig` sigue existiendo pero la app ya no lo
  usa para empezar partidas.
- Conflicto previsible con #66: ambos añaden la **migración 3** (ver §6).

---

## 3. #66 — Cambiar entre español e inglés (HU06, RF-19, RN-41)

### Qué hice

- **Dominio** (`src/domain/settings/`): `SUPPORTED_LANGUAGES = ['es', 'en']`
  como dato, `Language`, `FALLBACK_LANGUAGE = 'en'`, la regla RN-41
  (`initialLanguage`: el idioma principal del teléfono si está soportado; si
  no, inglés) y el evento `LanguageChanged`.
- **Aplicación**: `LoadLanguageUseCase` (elección guardada o idioma del
  teléfono) y `ChangeLanguageUseCase` (valida, guarda, publica el evento).
  Puertos `IDeviceLanguage` y `ILanguageSettingStore`.
- **Adaptadores**: catálogos tipados `Messages` en inglés y español
  (`src/adapters/presentation/i18n/`), `CATALOGS: Record<Language, Messages>`,
  `LanguageTexts` (Observer) e `ITextSource`, que reciben **todos** los
  presenters (cuenta, menú, resultado, clasificación) y el nuevo
  `SettingsPresenter`. `SqliteSettingsStore` (**migración 3**: tabla
  `settings` clave/valor).
- **Frameworks**: `ExpoDeviceLanguage` (`expo-localization`),
  `LanguageProvider` + `useMessages()` / `useLanguage()` /
  `useLocalizedText()`; **todas** las pantallas y el navegador leen el
  catálogo; nueva pantalla de Ajustes con el selector de idioma. `App.tsx`
  carga el idioma antes de la primera pantalla (sin parpadeo en inglés).
- **Decisión**: tomé la decisión 16 del plan (i18n propio +
  `expo-localization`) como **D-26** en `architecture.md` §10 y la marqué en
  el plan §7.
- **Dependencia nueva**: `expo-localization ~58.0.5` (estaba prevista en la
  tabla de dependencias del plan para RN-41).

### Por qué así

- **Sin i18next**: para dos idiomas y unos 150 textos, un catálogo tipado
  basta, y el compilador obliga a que cada idioma tenga **todos** los textos
  (con i18next las claves son strings y eso se pierde). Añadir un idioma =
  una entrada en `SUPPORTED_LANGUAGES` + su catálogo; no compila sin él.
- **Cambio sin reiniciar**: el use case publica `LanguageChanged`, el
  composition root mueve `LanguageTexts` y el `LanguageProvider` re-renderiza
  todo. Los presenters leen el catálogo **en el momento** de construir el
  view model, y las pantallas que cargan un view model ponen el idioma en las
  dependencias de su efecto.
- Las líneas de estado (instrucciones del juego) guardan un **selector** de
  mensaje y no el texto, así también cambian de idioma al vuelo.
- La regla RN-41 está en el dominio, no en la UI ni en el adaptador.

### Tests

Use cases (idioma del teléfono, fallback, elección guardada, idioma guardado
que ya no se soporta; cambio válido guarda y anuncia; cambio inválido no hace
nada), presenters (ajustes, cuenta cambiando de idioma en vivo), store SQLite
y un test de integración: teléfono en español → menú en español → elegir
inglés → menú en inglés y la UI notificada. Los tests existentes de
presenters siguen afirmando sus textos en inglés (se les inyecta el catálogo
inglés con un builder).

### Implicaciones

- **Los motivos de rechazo del motor** (p. ej. "A piece cell overlaps…") son
  texto en inglés dentro del dominio. Traducirlos exige códigos de motivo en
  el dominio (cambio de interfaz pública → requiere tu aprobación), así que
  las pantallas de Fit y Sort muestran un mensaje fijo traducido. Se pierde
  algo de detalle respecto a `main` (ver §5).
- `npx expo install` no pudo conectar con la API de Expo desde la sesión; la
  añadí con npm en la línea del SDK 58. Conviene correr
  `npx expo install --check` en local.
- **No lo probé en un teléfono**: solo tipos, lint y tests. Revisa la
  redacción en español.
- Movido `MAX_STARS = 3` al dominio (antes había dos `3` sueltos en
  presentación).
- Conflictos previsibles con #231 y #91 (ver §6).

---

## 4. #64 — Guía para añadir una quinta variante (HU10, RNF-01)

### Qué hice

- **Ensayo real** (no commiteado): en un worktree desechable creé una
  variante mínima `hexa-paint` (tocar celdas para pintarlas; gana cuando
  todas están pintadas) en un solo archivo de dominio, la registré y corrí
  `tsc`, ESLint y Jest. Resultado: **cero cambios en el motor y en la capa de
  aplicación**; una línea de registro y una entrada de menú. Fallaron **dos
  tests del menú** que comprueban la lista real de `MENU_VARIANTS`.
- **`docs/EXTENSIBILITY.md` reescrito según lo que el ensayo demostró**:
  - §1: qué es cierto hoy y qué no.
  - §2: los puntos de extensión que existen (presenter, proyección, pantalla)
    y el *presentation registry* (`ICellRenderer`, `IInputMapper`) marcado
    como **planificado, no construido** (la guía anterior lo daba por hecho).
  - §3 (nuevo): **archivos nuevos, archivos tocados (3) y archivos que no se
    tocan**, más los extra para variantes con niveles o con semilla
    configurada desde el panel (deuda conocida: ramas por `gameId`), los tests
    que cambian y un checklist.
  - §4 (nuevo): procedimiento del ensayo y **tabla de registro** con mi
    ensayo y filas vacías para el **11-12 y 12-12** (segundo criterio de
    aceptación: lo tiene que hacer el equipo).
  - §5 Hexa Quest actualizado a la arquitectura real.
- **Skill `add-variant` alineada** con la guía: pedía un *cast*
  (`session as IGameSession<…>`) que `AGENTS.md` prohíbe y nombres que no
  existen (`IUndoable`, `IScoringPolicy<TState>`).

### Por qué así

Una guía para la defensa tiene que ser **verificable**: en lugar de
describir la arquitectura ideal, documenté lo que hoy pasa de verdad al
añadir una variante, separando lo construido de lo planificado.

### Implicaciones

- La guía reconoce públicamente **deuda técnica**: `VariantPlaceholderScreen`
  elige pantalla con `if (gameId === …)`, `AppServices` tiene un
  `start<Variant>` por variante, `DEFAULT_LEVELS` y la configuración de
  semillas ramifican por `gameId`. Propuesta de follow-up: un registro de
  presentación y leer `usesSeed` / `usesLevels` de las factorías.
- Los dos tests del menú acoplados a la lista real se documentan, no se
  cambian (fuera de alcance de un issue de docs).
- El diagrama `client-extensibility.svg` sigue mostrando la arquitectura
  objetivo; añadí la aclaración en el texto, no lo regeneré.

Código del ensayo (por si lo queréis reutilizar el 11-12):

```ts
// src/domain/variants/hexa-paint/paint-game.ts (rehearsal, not committed)
export type Paint = 'painted';
export interface PaintMove { readonly cell: HexCoord }
export type PaintState = GameState;

class PaintScoring implements IScoringPolicy<number> {
  pointsFor(painted: number): number { return painted * 10; }
}

class PaintRules extends BaseGameRules<Paint, HexCoord, PaintMove, PaintState, number> {
  protected validate(board: Board<Paint, HexCoord>, _s: PaintState, move: PaintMove) {
    if (!board.contains(move.cell)) return 'outside';
    return board.isEmpty(move.cell) ? null : 'painted';
  }
  protected apply(board: Board<Paint, HexCoord>, _s: PaintState, move: PaintMove) {
    board.place(move.cell, 'painted');
  }
  protected resolve(_b: Board<Paint, HexCoord>, state: PaintState): Resolved<PaintState, number> {
    return { state, resolution: 1 };
  }
  protected evaluateEnd(board: Board<Paint, HexCoord>): GameOutcome | null {
    return board.shape.coords.every((c) => !board.isEmpty(c)) ? 'victory' : null;
  }
}

export function startPaintGame(radius = 1) {
  const geometry = new HexGeometry();
  return GameEngine.start({
    board: new Board<Paint, HexCoord>(BoardShape.ofRadius(geometry, radius), geometry),
    state: { score: 0, moveCount: 0 },
    rules: new PaintRules(new PaintScoring()),
    seed: null,
    history: new CommandHistory<PaintMove>({ allowancePerMove: 0, allowRedo: false }),
  });
}
// + PaintProgressModel (high score) and PaintVariantFactory (gameId 'hexa-paint',
//   usesSeed false, usesLevels false), registered with one line in the
//   composition root and one MENU_VARIANTS entry.
```

---

## 5. Decisiones que dejé para ti

1. **#91 — validadores vacíos**: ¿aceptas que, hasta #72/#89, ningún nivel
   descargado se guarde (fallar cerrado)? La alternativa es marcar #91 como
   bloqueado por #72 y #89 en vez de cerrarlo.
2. **#66 — motivos de rechazo**: propongo un issue de seguimiento para que el
   dominio devuelva **códigos** de motivo (`'outside-figure'`, `'overlap'`…)
   traducidos en el catálogo. Toca una interfaz pública del dominio
   (`MoveResult.reason`), por eso no lo hice. No abrí el issue.
3. **#64 — deuda por `gameId`**: ¿abrimos un issue para el registro de
   presentación y para que seeds/niveles lean `usesSeed`/`usesLevels`?
4. **#64 — tests del menú** acoplados a `MENU_VARIANTS`: ¿follow-up para que
   construyan su propia lista?
5. **Texto en español** de los catálogos (#66): revisa la redacción.

---

## 6. Cómo recoger las ramas y orden de integración

Las ramas solo existen en el contenedor de esta sesión (local). Si las
necesitas en GitHub, pídeme que las suba (`git push -u origin <rama>`), y
abrimos los PR cuando tú decidas.

**Conflictos al integrar** (comprobado con merges de prueba): las cuatro
ramas aplican limpias sobre `main` por separado, pero entre ellas:

- `#231` + `#91`: `composition-root.ts`, su test, `phase-log.md` y
  `AI_USAGE.md`.
- `#231` + `#66`: además `AccountScreen.tsx`, el test del
  `AccountPresenter` y `architecture.md`. Al resolverlo, los textos nuevos
  del logout (aviso, "Log out anyway", el mensaje de fallo) deben pasar al
  catálogo `Messages` (en/es).
- `#91` + `#66`: los dos añaden la **migración 3** en `sqlite-schema.ts`;
  quien entre segundo convierte la suya en la **versión 4** (añadir al final
  del array, nunca editar una migración ya aplicada).
- `#64`: solo `phase-log.md` / `AI_USAGE.md`.

Orden sugerido: `#64` → `#231` → `#91` → `#66` (el último es el que más
pantallas toca y absorbe los textos de #231).

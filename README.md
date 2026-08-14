# ZEK Prospect Finder

Herramienta interna de ZEK.WEBS para encontrar negocios locales que podrían necesitar una web, analizarlos y armar el mensaje de contacto.

## Arrancar

```bash
npm install
npm run dev
```

Abrir `http://localhost:3000`. Funciona sin ninguna key: busca con OpenStreetMap y genera mensajes con plantillas.

## API keys (opcionales)

```bash
cp .env.example .env.local
```

Completar en `.env.local`:

- `GOOGLE_MAPS_API_KEY` — mejora la búsqueda de negocios (Places API New). Sin ella, cae a OpenStreetMap.
- `ANTHROPIC_API_KEY` — genera los mensajes con Claude en vez de plantillas.

Detalles de cómo conseguir cada una están comentados en `.env.example`.

## Verificar la lógica

```bash
npm run verificar
```

30 comprobaciones sobre rubros, Instagram, WhatsApp, scoring y CSV. Las últimas 4 auditan sitios reales (necesita internet).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Corre el build |
| `npm run lint` | ESLint |
| `npm run verificar` | Tests de lógica pura |

## Estructura

```
app/
  page.tsx              Monta el dashboard
  api/search/route.ts   Busca + audita + puntúa negocios
  api/message/route.ts  Genera los 3 mensajes
  api/status/route.ts   Qué servicios están configurados
components/              UI (sidebar, tabla, panel de prospecto...)
lib/
  providers/             Google Places y OpenStreetMap
  site-audit.ts          Abre el sitio del negocio y lo evalúa
  scoring.ts              Score 0-100, determinista
  ai.ts                   Mensajes con Claude + fallback a plantillas
  storage.ts              Persistencia en localStorage
  csv.ts                  Exportación a CSV
scripts/verificar.mts    Script de verificación
```

## Notas de diseño

- **El score no lo calcula la IA.** Es una función determinista (`lib/scoring.ts`) para que el mismo negocio siempre dé el mismo puntaje y la tabla se pueda ordenar de forma confiable. La IA solo explica el resultado y escribe los mensajes.
- **No hay API para buscar Instagram de terceros.** Se detecta el link solo cuando el propio negocio lo puso en su sitio web. El resto queda "No encontrado".
- **No se envía nada automáticamente.** La herramienta busca, analiza y prepara el mensaje. El envío por WhatsApp o Instagram lo hace la persona, a mano.

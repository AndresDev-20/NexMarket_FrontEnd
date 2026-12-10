# NexMarket — Frontend

SPA de NexMarket. React 19 · Vite 8 · React Router · TanStack Query · React Hook Form + Zod · Radix UI · Motion · CSS Modules (BEM).

## Requisitos
- Node.js 22
- Backend de NexMarket corriendo (por defecto en `http://localhost:4002`)

## Ejecutar
```powershell
cd Frontend
npm install
npm run dev        # http://localhost:5173  (proxy /api → backend)
```
Si tu backend corre en otro puerto: `$env:VITE_API_PROXY_TARGET='http://localhost:4003'; npm run dev`.

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Compilación de producción en `dist/` |
| `npm test` | Pruebas (Vitest + Testing Library + msw) |
| `npm run lint` | ESLint |

## Estructura
```
src/
├── app/            App, rutas (AppRoutes), proveedores, layout (Sidebar, Topbar, CommandPalette), navegación
├── design-system/  tokens.css, global.css, motion.js y componentes base (index.js)
├── features/       auth · dashboard · roadmap · design-preview  (páginas, componentes, api por módulo)
├── lib/            http (axios + renovación de sesión), session, format (COP/fechas), permissions
└── tests/          setup, mocks (msw) y pruebas
```

## Reglas
- El access token vive **solo en memoria**; el refresh token, en la cookie httpOnly que maneja el navegador.
- El frontend **oculta** lo no permitido; el backend **autoriza** siempre.
- Dinero: se muestra con `formatMoney` y viaja al API como **string decimal** (nunca `Number`).
- Animaciones solo con `transform`/`opacity`; `prefers-reduced-motion` respetado (`MotionConfig reducedMotion="user"`).
- Diseño y componentes: [`../docs/DESIGN_SYSTEM.md`](../docs/DESIGN_SYSTEM.md).

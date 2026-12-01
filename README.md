# Stowa: 3D load planning from a packing list

Stowa turns a packing list into a container load plan you can turn around in 3D. Drop in a PDF, a spreadsheet, a photo of a delivery note or a pasted email. Stowa reads the cargo lines and packs them into a container or trailer so each drop unloads in order. You can then adjust the plan by hand, print a load sheet and share the plan with a link.

It is a portfolio project. The shipments, companies and people in it are fictional.

**Live demo:** https://stowa.vercel.app. Click **Open the live demo**, then **Enter the demo workspace**. No sign-up is needed.

![The load planner](docs/planner.png)

## What it does

- **Reads packing lists in the browser.**
  - PDFs go through pdf.js, spreadsheets and CSV through SheetJS, and photos and scans through Tesseract OCR.
  - A rule-based parser finds SKUs, quantities, sizes, weights and drops, and flags values it isn't sure of for review.
  - Free-form emails can go through an optional language model (Qwen 2.5, 1.5B) that runs on the device through WebGPU. This is the only AI in the app, and no data leaves the browser.
- **Packs the load.**
  - A deterministic 3D packer compares 16 strategies and keeps the fullest, best-balanced plan.
  - It respects the unload order, so later drops go in first. It also keeps 75% of each box's base supported, never puts anything on fragile goods, keeps heavy boxes off light ones, keeps "this side up" items upright and stays within payload.
  - The packing runs in a Web Worker, so the interface stays smooth.
- **Lets people adjust the plan.**
  - Drag a box in 3D and it snaps to walls and neighbours. Lock boxes, then re-pack the rest around them.
  - Typed rules such as "Unload Berlin first" or "Max stack height 1.8 m" are understood without AI.
- **Load sheet.**
  - A vector A4 PDF is made in the browser with pdf-lib. It holds the route, key figures, a drawing of the load, the unload plan, notes, sign-off boxes, top and side views, the manifest, and the loading sequence box by box.
- **Share link.**
  - The plan is compressed into the link's `#fragment`, which browsers never send to a server.
  - Whoever gets the link can view the plan in 3D, play the loading sequence, download the load sheet, or save a copy to their own workspace.
- **Workspace.**
  - Demo sign-in, saved shipments with autosave, duplicate, and delete with undo.
  - Pages for the fleet, monthly usage against plan limits, and settings.

| Landing page | Load sheet, page 1 |
| --- | --- |
| ![Landing page](docs/landing.png) | ![Load sheet](docs/load-sheet.png) |

## How it is built

| Layer | Choice |
| --- | --- |
| App | Next.js 15 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, lucide icons, Geist |
| 3D | three.js through React Three Fiber and drei |
| State | zustand, with the workspace persisted in the browser |
| Documents | pdf.js, SheetJS, Tesseract.js, pdf-lib |
| On-device AI | WebLLM |
| Tests | Vitest (packer, rules, parser, share links, load sheet, workspace) |

**Workspace storage.** The workspace (session, saved shipments and usage) lives in the browser's local storage, behind the actions of one store, `src/lib/workspace.ts`. Swapping in a hosted database and real authentication means changing those actions, not the screens.

**Self-hosted engines.** The PDF engine, OCR engine and load-sheet font are copied into `public/vendor` on install, so the app doesn't depend on outside CDNs.

```
src/
  app/                 routes: landing, login, /app workspace, /share, OG image
  components/
    landing/           marketing page and the animated 3D hero
    planner/           the load planner: panels, timeline, share and export
    scene/             the 3D scene: container, boxes, dragging, labels
    workspace/         dashboard, fleet, usage, settings, sign-in
    share/             the read-only shared view
    import/            the import dialog
  lib/
    packer.ts          3D bin packing with loading rules
    rules.ts           typed rules
    extract/           reading files into cargo lines
    ai/                the on-device language model
    load-sheet.ts      the PDF load sheet
    share.ts           share-link encoding
    workspace.ts       saved shipments, usage and limits
```

## Run it locally

You need Node 20 or later.

```bash
npm install      # also copies the PDF, OCR and font files into public/vendor
npm run dev      # http://localhost:3000
npm test         # unit tests
npm run build && npm start
```

## Deploy

The app runs on the free Vercel plan without any configuration:

1. Push the repository to GitHub.
2. In Vercel, choose **Add New → Project**, import the repository and deploy. The framework preset and build command are detected automatically.
3. Optional: set `NEXT_PUBLIC_SITE_URL` to your custom domain so link previews point there. Without it, the production `vercel.app` address is used.

No API keys or databases are needed.

## Author

Built by [kai](https://github.com/sk11001100).

## License

Copyright (c) 2026 kai. All rights reserved. The code is public so you can read it, but it may not be copied or reused without permission. See [LICENSE](LICENSE).

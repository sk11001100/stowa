// Copies the PDF and OCR engines and the load-sheet font into public/vendor, so nothing depends on an outside CDN.
// Runs after every install; the copies are git-ignored.
import { copyFileSync, mkdirSync } from "node:fs";

const files = {
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs": "pdf.worker.min.mjs",
  "node_modules/tesseract.js/dist/worker.min.js": "ocr/worker.min.js",
  // Only the LSTM engine is used; tesseract.js picks the fastest build the browser supports.
  "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js": "ocr/tesseract-core-lstm.wasm.js",
  "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js": "ocr/tesseract-core-simd-lstm.wasm.js",
  "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js": "ocr/tesseract-core-relaxedsimd-lstm.wasm.js",
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz": "ocr/eng.traineddata.gz",
  // Liberation Sans (SIL Open Font License) covers the accents in European place names.
  "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf": "fonts/LiberationSans-Regular.ttf",
  "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf": "fonts/LiberationSans-Bold.ttf",
  "node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION": "fonts/LICENSE_LIBERATION.txt",
};

for (const dir of ["ocr", "fonts"]) mkdirSync(`public/vendor/${dir}`, { recursive: true });
for (const [from, to] of Object.entries(files)) copyFileSync(from, `public/vendor/${to}`);
console.log(`copied ${Object.keys(files).length} files to public/vendor`);

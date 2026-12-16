import { copyFile } from "node:fs/promises";

// Keep the worker and the PDF.js browser library on the same locked version.
await copyFile(
  new URL(import.meta.resolve("pdfjs-dist/build/pdf.worker.min.mjs")),
  "public/pdf.worker.min.mjs",
);

// Bundle a self-contained, account-free presentation. Only browser assets enter this file.
import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
const data = (path: string, type: string) =>
  "data:" + type + ";base64," + read(path).toString("base64");
const icon = data("public/favicon.svg", "image/svg+xml");
const zip = data("public/ApplyFlow-Chrome.zip", "application/zip");
const worker = read("public/pdf.worker.min.mjs", "utf8");
const output = await build({
  write: false,
  bundle: true,
  jsx: "automatic",
  minify: true,
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents:
      'import {createRoot} from "react-dom/client";import Page from "./app/page";createRoot(document.getElementById("app")).render(<Page/>);',
  },
  plugins: [
    {
      name: "presentation",
      setup(b) {
        b.onLoad(
          { filter: /app\/(nav|page|desk|services|desk\/[\w-]+)\.tsx?$/ },
          ({ path }) => {
            const contents = read(path, "utf8")
              .replace(/const offline\s*=\s*false/, "const offline=true")

              .replace('href="/"', 'href="./ApplyFlow.html"')
              .replaceAll("/favicon.svg", icon)
              .replaceAll("/ApplyFlow-Chrome.zip", zip)
              .replace(
                /['"]\/pdf\.worker\.min\.mjs['"]/g,
                () =>
                  "URL.createObjectURL(new Blob([" +
                  JSON.stringify(worker) +
                  '],{type:"text/javascript"}))',
              );
            return { contents, loader: "tsx" };
          },
        );
      },
    },
  ],
});
const css =
  read("node_modules/@fontsource-variable/manrope/index.css", "utf8").replace(
    /url\(\.\/files\/(.*?)\)/g,
    (_, name) =>
      "url(" +
      data(
        "node_modules/@fontsource-variable/manrope/files/" + name,
        "font/woff2",
      ) +
      ")",
  ) +
  read("app/globals.css", "utf8").replaceAll(
    "/flow.svg",
    data("public/flow.svg", "image/svg+xml"),
  );
const bundle = output.outputFiles[0].text.replaceAll("</script", "<\\/script");
mkdirSync("outputs", { recursive: true });
writeFileSync(
  "outputs/ApplyFlow.html",
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ApplyFlow · Демо</title><link rel="icon" href="' +
    icon +
    '"><style>' +
    css +
    '</style><div id="app"></div><script>' +
    bundle +
    "</script></html>",
);

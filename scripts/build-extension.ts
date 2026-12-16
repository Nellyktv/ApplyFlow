import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { zipSync } from "fflate";

// Only explicit browser entry points and static files enter the download.
const files: Record<string, Uint8Array> = {};
for (const name of [
  "manifest.json",
  "options.html",
  "content.css",
  "README.txt",
]) {
  files[name] = await readFile("chrome-extension/" + name);
}
for (const entry of ["background", "content", "options"]) {
  const result = await build({
    entryPoints: ["chrome-extension/" + entry + ".ts"],
    bundle: true,
    write: false,
    format: entry === "background" ? "esm" : "iife",
    target: "chrome102",
    platform: "browser",
  });
  files[entry + ".js"] = result.outputFiles[0].contents;
}
const dir = "out/chrome-extension";
await mkdir(dir, { recursive: true });
for (const [file, contents] of Object.entries(files)) {
  await writeFile(dir + "/" + file, contents);
}
await writeFile(
  "public/ApplyFlow-Chrome.zip",
  zipSync(files, { mtime: new Date(2000, 0, 1) }),
);

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "@fontsource-variable/manrope";
import "../app/globals.css";
import Page from "../app/page";

const root = createRoot(document.getElementById("app")!);
flushSync(() => root.render(<Page />));
// Direct links in the README can target sections rendered after HTML parsing.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

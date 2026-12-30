import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { url as accountsUrl } from "./src/account/dexo-account-config.js";

// Same strict CSP as the rest of dexo.games. Nothing here talks off-origin except
// to the Supabase project behind dexo.games accounts.
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self'; img-src 'self' data: blob:; " +
  `connect-src 'self' https://dexo.games ${accountsUrl}; ` +
  "base-uri 'self'; form-action 'none';";

function injectCspOnBuild(): Plugin {
  return {
    name: "inject-csp-on-build",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace("</title>", `</title>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">`),
  };
}

/** Everybody needs the account module, but the page only finds out once everything else is running. */
function fetchAccountEarly(): Plugin {
  return {
    name: "fetch-account-early",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: (_, { bundle }) => Object.values(bundle ?? {}).filter((x) => x.type === "chunk" && x.name === "dexo-account").map((x) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `/${x.fileName}` }, injectTo: "head" as const })),
    },
  };
}

export default defineConfig({ base: "/", plugins: [react(), injectCspOnBuild(), fetchAccountEarly()] });

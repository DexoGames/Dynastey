import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { url as accountsUrl } from "./src/account/dexo-account-config.js";

// Same strict CSP as the rest of dexo.games. Nothing here talks off-origin except
// to the Supabase project behind dexo.games accounts.
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self'; img-src 'self' data: blob:; " +
  `connect-src 'self' ${accountsUrl}; ` +
  "base-uri 'self'; form-action 'none';";

function injectCspOnBuild(): Plugin {
  return {
    name: "inject-csp-on-build",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace("</title>", `</title>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">`),
  };
}

export default defineConfig({ base: "/", plugins: [react(), injectCspOnBuild()] });

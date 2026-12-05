// vite.config.js
import { publicTermsPage } from "./scripts/payfastPublicTerms.mjs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import manifest from "./public/manifest.json" with { type: "json" };

export default defineConfig(({mode}) => {
  const isNativeBuild =
    process.env.FANM_NATIVE_BUILD === "1";

  return {
    plugins: [
      react(),
      {
        name: "fanm-public-terms",
        configureServer(server) { attachReleasePreview(server, mode); },
        configurePreviewServer(server) { attachReleasePreview(server, mode); },
        generateBundle() {
          this.emitFile({type:"asset",fileName:"terms.html",source:publicTermsPage()});
        },
      },
      !isNativeBuild &&
        VitePWA({
          registerType: "autoUpdate",
          includeAssets: [
            "pwa/icon-192.png",
            "pwa/icon-512.png",
          ],
          manifest,
          workbox: {
            globPatterns: [
              "**/*.{js,css,html,ico,png,svg,webp,woff2}",
            ],
            maximumFileSizeToCacheInBytes:
              5 * 1024 * 1024,
          },
        }),
    ].filter(Boolean),
    base: "/",
  };
});

// The public availability endpoint is read-only; Firebase Hosting handles this route in deployed builds.
function attachReleasePreview(server, mode) {
  server.middlewares.use("/shop-release-status", async (req, res) => {
    if (req.method !== "GET") { res.statusCode=405; res.end(); return; }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const project=mode === "staging" ? "five-asides-near-me-staging" : "five-asides-near-me";
    try {
      const response=await fetch(`https://us-central1-${project}.cloudfunctions.net/kitShop`, {signal:AbortSignal.timeout(10000)});
      const value=await response.json();
      res.statusCode=response.ok?200:503;
      res.end(JSON.stringify({released:response.ok&&value.released===true}));
    } catch (_) { res.statusCode=503; res.end(JSON.stringify({released:false})); }
  });
}

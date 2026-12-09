import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, URL } from "url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import environment from "vite-plugin-environment";

const ii_url =
  process.env.DFX_NETWORK === "local"
    ? `http://uqzsh-gqaaa-aaaaa-aaadq-cai.localhost:8081/authorize`
    : `https://id.ai/authorize`;

process.env.II_URL = process.env.II_URL || ii_url;

/**
 * A build identifier derived from the frontend source itself, so it changes
 * whenever any source file changes. It is computed at build time and injected
 * as a compile-time constant, so the running bundle always carries the
 * identifier of the exact source it was built from.
 */
function computeFrontendBuildId() {
  const srcDir = fileURLToPath(new URL("./src", import.meta.url));
  const hash = createHash("sha256");

  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries.sort()) {
      const full = join(dir, entry);
      let stat;
      try {
        stat = statSync(full);
      } catch {
        continue;
      }
      if (stat.isDirectory()) {
        walk(full);
      } else if (stat.isFile()) {
        hash.update(full);
        try {
          hash.update(readFileSync(full));
        } catch {
          // Unreadable file: its path alone still contributes to the hash.
        }
      }
    }
  }

  walk(srcDir);

  let commit = "";
  try {
    commit = execSync("git rev-parse --short HEAD", {
      cwd: fileURLToPath(new URL(".", import.meta.url)),
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    commit = "";
  }

  const digest = hash.digest("hex").slice(0, 12);
  return commit ? `${commit}-${digest}` : digest;
}

const frontendBuildId = computeFrontendBuildId();
const frontendBuildTime = new Date().toISOString();

export default defineConfig({
  logLevel: "error",
  define: {
    global: "globalThis",
    __FRONTEND_BUILD_ID__: JSON.stringify(frontendBuildId),
    __FRONTEND_BUILD_TIME__: JSON.stringify(frontendBuildTime),
  },
  build: {
    emptyOutDir: true,
    sourcemap: false,
    minify: false,
  },
  optimizeDeps: {
    rolldownOptions: {
      transform: { define: { global: "globalThis" } },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4943",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    environment("all", { prefix: "CANISTER_" }),
    environment("all", { prefix: "DFX_" }),
    environment({
      II_URL: process.env.II_URL,
      II_CANISTER_ID: process.env.II_CANISTER_ID || (new URL(process.env.II_URL || "https://id.ai").hostname === "beta.id.ai" ? "fgte5-ciaaa-aaaad-aaatq-cai" : "rdmx6-jaaaa-aaaaa-aaadq-cai"),
    }),
    react(),
  ],
  resolve: {
    alias: [
      {
        find: "declarations",
        replacement: fileURLToPath(new URL("../declarations", import.meta.url)),
      },
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
    ],
    dedupe: ["@icp-sdk/core"]
  },
});

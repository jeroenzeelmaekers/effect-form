// Writes the nginx snippet that sends the Content-Security-Policy for the
// prerendered pages.
//
// The only executable inline script is the theme script in `index.html`,
// which runs before first paint. It is allowed by its SHA-256 hash, so the
// hash is computed from the built pages rather than written by hand.
//
// Usage: node tools/csp/write-csp.mjs <dist dir> <output file>
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [distDir, outputFile] = process.argv.slice(2);

if (!distDir || !outputFile) {
  throw new Error(
    "Usage: node tools/csp/write-csp.mjs <dist dir> <output file>",
  );
}

// A `<script>` with no attributes is a classic inline script. JSON data
// scripts (`type="application/json"`) are never executed, so CSP ignores them.
const inlineScript = /<script>([\s\S]*?)<\/script>/g;

const hashes = new Set();

for (const file of readdirSync(distDir)) {
  if (!file.endsWith(".html")) continue;

  const html = readFileSync(path.join(distDir, file), "utf8");

  for (const [, source] of html.matchAll(inlineScript)) {
    const digest = createHash("sha256").update(source, "utf8").digest("base64");

    hashes.add(`'sha256-${digest}'`);
  }
}

const policy = [
  `script-src 'self' ${[...hashes].join(" ")}`.trim(),
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
].join("; ");

// Report-only until the policy has been watched in production: violations
// are logged in the browser console without blocking anything.
writeFileSync(
  outputFile,
  `add_header Content-Security-Policy-Report-Only "${policy}" always;\n`,
);

console.log(`Wrote ${outputFile} with ${hashes.size} inline script hash(es).`);

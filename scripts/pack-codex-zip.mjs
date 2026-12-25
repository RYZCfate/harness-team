/** Pack `dist/codex-marketplace/plugins/harness-team` into an OpenAI Plugin Directory `.zip`. */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const PLUGIN_ROOT = path.join(PROJECT_ROOT, "dist", "codex-marketplace", "plugins", "harness-team");
const OUT_ZIP = path.join(PROJECT_ROOT, "dist", "harness-team-codex-plugin.zip");

if (!fs.existsSync(path.join(PLUGIN_ROOT, "plugin.json"))) {
  execFileSync(process.execPath, [path.join(__dirname, "build-codex-plugin.mjs")], {
    stdio: "inherit",
  });
}

fs.rmSync(OUT_ZIP, { force: true });

if (process.platform === "win32") {
  // Include dotfiles (`.codex-plugin`, `.mcp.json`) AND force POSIX `/` entry paths for Linux/macOS extractors
  const escapedRoot = PLUGIN_ROOT.replace(/'/g, "''");
  const escapedZip = OUT_ZIP.replace(/'/g, "''");
  const ps = [
    "Add-Type -AssemblyName System.IO.Compression;",
    "Add-Type -AssemblyName System.IO.Compression.FileSystem;",
    `$root = (Resolve-Path '${escapedRoot}').Path;`,
    `$zip = [System.IO.Compression.ZipFile]::Open('${escapedZip}', [System.IO.Compression.ZipArchiveMode]::Create);`,
    "try {",
    "  Get-ChildItem -LiteralPath $root -Recurse -Force -File | ForEach-Object {",
    "    $rel = $_.FullName.Substring($root.Length).TrimStart('\\', '/') -replace '\\\\', '/';",
    "    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null;",
    "  }",
    "} finally { $zip.Dispose() }",
  ].join(" ");
  execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
} else {
  execFileSync("zip", ["-rq", OUT_ZIP, "."], { cwd: PLUGIN_ROOT, stdio: "inherit" });
}

const sizeKb = Math.round(fs.statSync(OUT_ZIP).size / 1024);
console.log(`Packed OpenAI Plugin Directory ZIP (${sizeKb} KB) -> ${OUT_ZIP}`);

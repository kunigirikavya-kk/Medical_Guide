import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const serverDirectory = path.resolve(scriptDirectory, "..");
const sourceDirectory = path.join(serverDirectory, "src");
const errors = [];

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return entry.isFile() && entry.name.endsWith(".js") ? [fullPath] : [];
  });
}

function resolveRelativeImport(importerPath, specifier) {
  const requestedPath = path.resolve(path.dirname(importerPath), specifier);
  const candidates = path.extname(requestedPath)
    ? [requestedPath]
    : [requestedPath, `${requestedPath}.js`, `${requestedPath}.mjs`, path.join(requestedPath, "index.js")];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      // Verify exact path casing segment-by-segment; this catches Windows-only casing mistakes in CI.
      const relative = path.relative(serverDirectory, candidate);
      let cursor = serverDirectory;
      let caseMismatch = false;
      for (const segment of relative.split(path.sep)) {
        if (!fs.existsSync(cursor) || !fs.statSync(cursor).isDirectory()) {
          caseMismatch = true;
          break;
        }
        const actualName = fs.readdirSync(cursor).find((name) => name.toLowerCase() === segment.toLowerCase());
        if (!actualName || actualName !== segment) {
          caseMismatch = true;
          break;
        }
        cursor = path.join(cursor, segment);
      }
      if (caseMismatch) {
        errors.push(`${path.relative(serverDirectory, importerPath)} imports "${specifier}" with incorrect path casing.`);
      }
      return true;
    }
  }

  // On case-sensitive CI, also report case-only mismatches explicitly.
  let cursor = path.dirname(importerPath);
  for (const segment of specifier.split("/")) {
    if (segment === "." || segment === "") continue;
    if (segment === "..") {
      cursor = path.dirname(cursor);
      continue;
    }
    if (!fs.existsSync(cursor) || !fs.statSync(cursor).isDirectory()) break;
    const actualName = fs.readdirSync(cursor).find((name) => name.toLowerCase() === segment.toLowerCase());
    if (actualName && actualName !== segment) {
      errors.push(`${path.relative(serverDirectory, importerPath)} imports "${specifier}" with incorrect path casing (found "${actualName}" instead of "${segment}").`);
      return false;
    }
    cursor = path.join(cursor, segment);
  }

  errors.push(`${path.relative(serverDirectory, importerPath)} imports missing file "${specifier}".`);
  return false;
}

const sourceFiles = walk(sourceDirectory);
for (const filePath of sourceFiles) {
  const source = fs.readFileSync(filePath, "utf8");
  const importPattern = /\b(?:import|export)\s+(?:[^"'\n]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1];
    if (specifier.startsWith(".")) resolveRelativeImport(filePath, specifier);
  }
}

if (errors.length) {
  console.error("Backend import validation failed:");
  for (const error of [...new Set(errors)]) console.error(` - ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Validated relative imports in ${sourceFiles.length} backend JavaScript files.`);
}

for (const filePath of sourceFiles) {
  // Parse every source file without executing it or connecting to external services.
  const result = await import("node:child_process").then(({ spawnSync }) =>
    spawnSync(process.execPath, ["--check", filePath], { encoding: "utf8" })
  );
  if (result.status !== 0) {
    errors.push(`${path.relative(serverDirectory, filePath)} has a JavaScript syntax error:\n${result.stderr || result.stdout}`);
  }
}

if (errors.length) {
  console.error("Backend validation found errors:");
  for (const error of [...new Set(errors)]) console.error(` - ${error}`);
  process.exitCode = 1;
}

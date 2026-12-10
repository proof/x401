import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderSpec } from "./render-spec.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const outputDir = path.join(repoRoot, "www");
const headersFile = path.join(repoRoot, "_headers");
const latestDir = path.join(outputDir, "spec", "latest");

process.chdir(repoRoot);

const { version } = JSON.parse(await readFile(path.join(repoRoot, "package.json"), "utf8"));
const { specs = [] } = JSON.parse(await readFile(path.join(repoRoot, "specs.json"), "utf8"));

await rm(outputDir, { recursive: true, force: true });
await renderSpec({ nowatch: true });

const currentVersionDir = path.join(outputDir, "spec", version);
const renderedBySpecUp = specs.some(
  (spec) => path.resolve(repoRoot, spec.output_path ?? "") === currentVersionDir,
);
if (!renderedBySpecUp) {
  await cp(latestDir, currentVersionDir, { recursive: true });
}

await writeFile(
  path.join(outputDir, "index.html"),
  `<!doctype html>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="0; url=/spec/latest/" />
<title>x401 Specification</title>
<p>Redirecting to <a href="/spec/latest/">the x401 specification</a>.</p>
`,
);
await writeFile(
  path.join(outputDir, "404.html"),
  `<!doctype html>
<meta charset="utf-8" />
<title>x401: Not Found</title>
<p>Not found. See <a href="/spec/latest/">the latest x401 specification</a>.</p>
`,
);
await writeFile(
  path.join(outputDir, "_redirects"),
  "/         /spec/latest/  302\n/spec     /spec/latest/  302\n/spec/    /spec/latest/  302\n",
);
const specSource = await readFile(path.join(repoRoot, "spec.md"), "utf8");
const appendices = specSource.slice(specSource.indexOf("## Appendix C"));
const schemaBaseUrl = "https://x401.proof.com/spec/schemas/";
const publishedSchemas = [...appendices.matchAll(/```json\n([\s\S]*?)\n```/g)]
  .map(([, block]) => JSON.parse(block))
  .filter((schema) => typeof schema.$id === "string" && schema.$id.startsWith(schemaBaseUrl));
for (const expected of ["request.json", "response.json", "result.json"]) {
  if (!publishedSchemas.some((schema) => schema.$id === schemaBaseUrl + expected)) {
    throw new Error(`spec.md has no JSON Schema with $id ${schemaBaseUrl}${expected}`);
  }
}
for (const schema of publishedSchemas) {
  const schemaPath = path.join(outputDir, new URL(schema.$id).pathname);
  await mkdir(path.dirname(schemaPath), { recursive: true });
  await writeFile(schemaPath, `${JSON.stringify(schema, null, 2)}\n`);
}
await cp(path.join(repoRoot, "poppy"), path.join(outputDir, "poppy"), { recursive: true });
await cp(headersFile, path.join(outputDir, "_headers"));
await writeFile(path.join(outputDir, ".nojekyll"), "");

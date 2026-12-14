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

const requiredSchemas = ["request.json", "response.json", "result.json"];
for (const spec of specs) {
  const specDir = path.resolve(repoRoot, spec.output_path);
  const markdown = (
    await Promise.all(
      spec.markdown_paths.map((file) => readFile(path.join(repoRoot, spec.spec_directory, file), "utf8")),
    )
  ).join("\n");
  const appendixStart = markdown.indexOf("## Appendix C");
  if (appendixStart === -1) {
    continue;
  }
  const appendices = markdown.slice(appendixStart);
  const schemas = [...appendices.matchAll(/```json\n([\s\S]*?)\n```/g)]
    .map(([, block]) => JSON.parse(block))
    .filter((schema) => typeof schema.$id === "string" && schema.$id.includes("/schemas/"));
  if (specDir === latestDir) {
    for (const name of requiredSchemas) {
      const expectedId = `https://x401.proof.com/spec/${version}/schemas/${name}`;
      if (!schemas.some((schema) => schema.$id === expectedId)) {
        throw new Error(`spec.md has no JSON Schema with $id ${expectedId}`);
      }
    }
  }
  await mkdir(path.join(specDir, "schemas"), { recursive: true });
  for (const schema of schemas) {
    await writeFile(
      path.join(specDir, "schemas", path.basename(new URL(schema.$id).pathname)),
      `${JSON.stringify(schema, null, 2)}\n`,
    );
  }
}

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
  "/         /spec/latest/  302\n/spec     /spec/latest/  302\n/spec/    /spec/latest/  302\n/poppy    /poppy/1/      302\n/poppy/   /poppy/1/      302\n",
);
await cp(path.join(repoRoot, "poppy"), path.join(outputDir, "poppy"), {
  recursive: true,
  filter: (source) => !source.endsWith(".md"),
});
await cp(headersFile, path.join(outputDir, "_headers"));
await writeFile(path.join(outputDir, ".nojekyll"), "");

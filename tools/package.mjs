import { build } from "vite";
import { writeFileSync, readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
await build({
  configFile: false,
  build: {
    outDir: "dist/sdk",
    lib: {
      entry: "packages/sdk/public.tsx",
      formats: ["es"],
      fileName: () => "index.js",
      cssFileName: "style",
    },
    rollupOptions: { external: ["react", "react/jsx-runtime", "lucide-react"] },
  },
});
execFileSync("node_modules/.bin/tsc", [
  "--emitDeclarationOnly",
  "--declaration",
  "--outDir",
  "dist/sdk",
  "--target",
  "ES2022",
  "--module",
  "ESNext",
  "--moduleResolution",
  "bundler",
  "--jsx",
  "react-jsx",
  "--strict",
  "--skipLibCheck",
  "--allowImportingTsExtensions",
  "packages/sdk/public.tsx",
]);
for (const f of readdirSync("dist/sdk").filter((f) => f.endsWith(".d.ts"))) {
  const path = "dist/sdk/" + f;
  writeFileSync(
    path,
    readFileSync(path, "utf8")
      .replace(/(from ["']\.\/[^"']+?)(?:\.ts)?(["'])/g, "$1.js$2")
      .replace(/import ["']\.\/ui.css["'];?/g, "")
      .replaceAll("./index.js", "./renderer.js"),
  );
}
import { renameSync } from "node:fs";
renameSync("dist/sdk/index.d.ts", "dist/sdk/renderer.d.ts");
writeFileSync(
  "dist/sdk/package.json",
  JSON.stringify({
    name: "@prism-local/react",
    version: "0.1.0",
    type: "module",
    main: "./index.js",
    types: "./public.d.ts",
    exports: {
      ".": { types: "./public.d.ts", import: "./index.js" },
      "./style.css": "./style.css",
    },
    peerDependencies: { react: ">=19" },
    dependencies: { "lucide-react": "0.487.0" },
  }),
);
execFileSync("npm", [
  "pack",
  "--cache",
  ".cache",
  "--offline",
  "./dist/sdk",
  "--ignore-scripts",
  "--pack-destination",
  "dist",
]);

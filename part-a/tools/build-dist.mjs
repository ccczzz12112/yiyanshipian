#!/usr/bin/env node
/* A 部分部署打包：把验证过的静态产物复制到 dist/（Qoder Sites webDirectory）。
   用法：node part-a/tools/build-dist.mjs */
import { mkdirSync, copyFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIST = join(ROOT, "dist");
const FILES = ["index.html", "part-b/theme.css", "js/data.js", "part-a/engine.js", "part-a/app.js"];

rmSync(DIST, { recursive: true, force: true });
for (const f of FILES) {
  const dest = join(DIST, f);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(ROOT, f), dest);
}
console.log("✓ dist/ 已生成：" + FILES.join(", "));
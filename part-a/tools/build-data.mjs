#!/usr/bin/env node
/* A 部分构建工具：校验 B 部分的 JSON 内容，生成 js/data.js（file:// 直开可用，无需服务器）。
   用法：node part-a/tools/build-data.mjs */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const J = (v) => JSON.stringify(v);
const fail = (msg) => { console.error("✗ 内容校验失败：" + msg); process.exit(1); };

const rulesDoc = JSON.parse(readFileSync(join(ROOT, "part-b/rules.json"), "utf8"));
const scenes = JSON.parse(readFileSync(join(ROOT, "part-b/scenes.json"), "utf8"));
const samples = JSON.parse(readFileSync(join(ROOT, "part-b/samples.json"), "utf8"));

const cats = rulesDoc.categories;
if (!cats || typeof cats !== "object") fail("rules.json 缺少 categories");
for (const [key, c] of Object.entries(cats)) {
  if (!c.name || !c.badge || !/^#[0-9A-Fa-f]{6}$/.test(c.color || "")) fail(`分类 ${key} 需要 name/badge/#RRGGBB color`);
}

const ids = new Set();
for (const r of rulesDoc.rules) {
  if (!/^[A-Z]\d{2}$/.test(r.id || "")) fail(`规则 id 格式应为 字母+两位数字：${r.id}`);
  if (ids.has(r.id)) fail(`规则 id 重复：${r.id}`);
  ids.add(r.id);
  if (!cats[r.c]) fail(`规则 ${r.id} 的分类 ${r.c} 不存在`);
  if (![1, 2, 3].includes(r.w)) fail(`规则 ${r.id} 权重 w 必须是 1/2/3`);
  if (!r.n || !r.e) fail(`规则 ${r.id} 缺少名称 n 或大白话解释 e`);
  const hasK = Array.isArray(r.k) && r.k.length && r.k.every((k) => typeof k === "string" && k.length);
  const hasP = typeof r.pattern === "string" && r.pattern.length;
  if (!hasK && !hasP) fail(`规则 ${r.id} 需要关键词 k 或正则 pattern 至少一种`);
  if (hasP) {
    if (!/^[gimsuy]*$/.test(r.flags || "")) fail(`规则 ${r.id} 正则 flags 非法`);
    try { new RegExp(r.pattern, r.flags || ""); } catch (e) { fail(`规则 ${r.id} 正则无法编译：${e.message}`); }
  }
}
for (const s of scenes) {
  if (!s.id || !s.title || !s.hook || !s.tip || !s.sample || !Array.isArray(s.lines) || !cats[s.cat]) fail(`情景卡 ${s.id || "?"} 字段不完整`);
}
if (samples.length < 3) fail("samples.json 至少 3 条示例");
for (const s of samples) if (!s.id || !s.label || !s.text) fail(`示例 ${s.id || "?"} 字段不完整`);

const ruleSrc = (r) => {
  const parts = [`id:${J(r.id)}`, `c:${J(r.c)}`, `w:${r.w}`, `n:${J(r.n)}`];
  if (r.k) parts.push(`k:${J(r.k)}`);
  if (r.pattern) parts.push(`r:new RegExp(${J(r.pattern)},${J(r.flags || "")})`);
  parts.push(`e:${J(r.e)}`);
  return "  {" + parts.join(", ") + "}";
};
const coreCount = rulesDoc.rules.filter((r) => r.c !== "common").length;

const out = `/* 本文件由 part-a/tools/build-data.mjs 从 part-b/*.json 自动生成 —— 请勿直接编辑。
   改内容请改 part-b/rules.json、scenes.json、samples.json，然后运行：
   node part-a/tools/build-data.mjs */

const CATEGORIES = ${J(cats)};

const RULES = [
${rulesDoc.rules.map(ruleSrc).join(",\n")}
];

const SAMPLES = ${J(samples)};

const SCENES = ${J(scenes)};

const RULE_COUNT_TEXT = '${coreCount} 条防骗规则 · 六大骗局分类';
`;
mkdirSync(join(ROOT, "js"), { recursive: true });
writeFileSync(join(ROOT, "js/data.js"), out);
console.log(`✓ 校验通过：${rulesDoc.rules.length} 条规则（核心 ${coreCount}）、${scenes.length} 张情景卡、${samples.length} 条示例 → js/data.js`);
#!/usr/bin/env node
/* A 部分边界用例回归：node part-a/tests/regression.mjs
   覆盖：3 示例稳定红黄绿、5 情景卡、误报边界、空/超长/注入输入、标红合并。 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const load = (p) => readFileSync(join(ROOT, p), "utf8");
eval(load("js/data.js") + "\n" + load("part-a/engine.js") + "\nglobalThis.__E = { detect, highlightHtml, RULES, SAMPLES, SCENES };");
const { detect, highlightHtml, RULES, SAMPLES, SCENES } = globalThis.__E;

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (detail ? " —— " + detail : "")); }
}
const verdictOf = (t) => detect(t).verdict;

console.log("示例稳定分级");
const expectSample = { "demo-red": "red", "demo-yellow": "yellow", "demo-green": "green" };
for (const s of SAMPLES) {
  const r = detect(s.text);
  check(s.id + " → " + expectSample[s.id], r.verdict === expectSample[s.id], r.verdict);
}
const red = detect(SAMPLES[0].text);
check("红示例命中 I01/I02", red.hits.some((h) => h.rule.id === "I01") && red.hits.some((h) => h.rule.id === "I02"));
const yellow = detect(SAMPLES[1].text);
check("黄示例命中 P09/C02", yellow.hits.some((h) => h.rule.id === "P09") && yellow.hits.some((h) => h.rule.id === "C02"));
check("绿示例零命中", detect(SAMPLES[2].text).hits.length === 0);

console.log("情景卡试查");
for (const sc of SCENES) check(sc.id + " → red", verdictOf(sc.sample) === "red", verdictOf(sc.sample));

console.log("资金盘话术识别");
check("月息8% → red", verdictOf("月息8%跟老师做单") === "red");
check("月息0.8%静态收益 → red", verdictOf("月息0.8%静态收益") === "red");
check("年化18%保本保息 → red", verdictOf("年化18%保本保息") === "red");
check("年化收益18% → yellow", verdictOf("年化收益18%") === "yellow");
check("日赚200手机兼职 → yellow", verdictOf("日赚200手机兼职") === "yellow");

console.log("正规表述不误报");
for (const t of ["年化3.5%稳健理财", "年化3.8%定期理财", "年化4.6%养老保险", "年化收益3.5%", "日息0.05%借呗正常计息", "您的银行卡已开通自动扣费每月扣款10元"]) {
  check(JSON.stringify(t) + " → green", verdictOf(t) === "green", verdictOf(t));
}

console.log("边界输入");
check("空串 → green", verdictOf("") === "green");
check("纯符号 → green", verdictOf("！！！？？？123") === "green");
check("超长重复不崩溃", verdictOf("稳赚不赔".repeat(300)) === "yellow");
const xss = "<img src=x onerror=alert(1)>稳赚不赔";
check("HTML 注入被转义", !highlightHtml(xss, detect(xss).ranges).includes("<img"));
check("相邻标红合并", detect("稳赚不赔稳赚").ranges.length === 1);
check("规则数 ≥100", RULES.filter((r) => r.c !== "common").length >= 100);

console.log(`\n${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
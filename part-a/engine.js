/* 一眼识骗 · 本地检测引擎：detect / highlight，无网络、无依赖 */

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function detect(text) {
  const hits = [];
  const ranges = [];
  for (const rule of RULES) {
    const phrases = [];
    if (rule.k) {
      for (const kw of rule.k) {
        let i = text.indexOf(kw);
        while (i !== -1) {
          phrases.push([i, i + kw.length, kw]);
          i = text.indexOf(kw, i + kw.length);
        }
      }
    }
    if (rule.r) {
      const flags = rule.r.flags.includes('g') ? rule.r.flags : rule.r.flags + 'g';
      const re = new RegExp(rule.r.source, flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m[0]) phrases.push([m.index, m.index + m[0].length, m[0]]);
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    }
    if (phrases.length) {
      const uniq = [];
      const seen = new Set();
      for (const p of phrases) {
        const key = p[0] + ':' + p[1];
        if (!seen.has(key)) { seen.add(key); uniq.push(p); }
      }
      hits.push({ rule, phrases: uniq });
      ranges.push(...uniq);
    }
  }

  const score = hits.reduce((s, h) => s + h.rule.w, 0);
  const strong = hits.filter(h => h.rule.w >= 3).length;
  let verdict;
  if (strong >= 2 || score >= 8) verdict = 'red';
  else if (score >= 2) verdict = 'yellow';
  else verdict = 'green';

  const order = ['invest', '官方', '客服', '熟人', 'task', 'prize', 'common'];
  hits.sort((a, b) => (b.rule.w - a.rule.w) || (order.indexOf(a.rule.c) - order.indexOf(b.rule.c)));

  const catCount = {};
  for (const h of hits) catCount[h.rule.c] = (catCount[h.rule.c] || 0) + 1;
  let topCat = null, topN = 0;
  for (const c in catCount) if (catCount[c] > topN) { topN = catCount[c]; topCat = c; }

  return { text, verdict, score, strong, hits, ranges: mergeRanges(ranges), topCat, time: Date.now() };
}

function mergeRanges(ranges) {
  if (!ranges.length) return [];
  const sorted = ranges.slice().sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const out = [sorted[0].slice()];
  for (let i = 1; i < sorted.length; i++) {
    const last = out[out.length - 1], cur = sorted[i];
    if (cur[0] <= last[1]) last[1] = Math.max(last[1], cur[1]);
    else out.push(cur.slice());
  }
  return out;
}

function highlightHtml(text, ranges) {
  let html = '', pos = 0;
  for (const [s, e] of ranges) {
    html += escapeHtml(text.slice(pos, s));
    html += '<mark class="hl">' + escapeHtml(text.slice(s, e)) + '</mark>';
    pos = e;
  }
  html += escapeHtml(text.slice(pos));
  return html;
}

const VERDICTS = {
  red: {
    word: '危 险', tag: '很可能是诈骗',
    line: '这条消息命中多处典型诈骗话术，千万不要按它说的做。',
    advice: ['不点链接、不下载软件', '不转账、不给验证码', '先打电话问子女或打 96110'],
    speak: '注意！这条消息很可能是诈骗。请不要点链接，不要转账，不要给任何人验证码。先打电话问问子女。'
  },
  yellow: {
    word: '可 疑', tag: '先别急着操作',
    line: '这条消息有一些可疑之处，真假还没法确定，先停一停。',
    advice: ['先不点链接、不填信息', '打官方客服电话核实', '拿不准就发给子女看看'],
    speak: '这条消息有点可疑，先别急着操作。不要点里面的链接，请打官方客服电话核实，或者发给子女看看。'
  },
  green: {
    word: '未见风险', tag: '没发现明显诈骗特征',
    line: '没有发现明显的诈骗话术。但涉及钱的事，仍要电话或当面核实。',
    advice: ['涉及转账仍要电话核实', '陌生号码提到钱就多问一句', '拿不准随时再来查'],
    speak: '没有发现明显的诈骗特征。不过只要涉及转钱，还是要打电话或者当面核实一下。'
  }
};
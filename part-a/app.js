/* 一眼识骗 · 页面交互：结果渲染 / 朗读 / 拨号 / Canvas 分享卡 / 历史 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  const LS_HISTORY = 'yysp_history_v1';
  const LS_PHONE = 'yysp_child_phone_v1';
  const LS_FONT = 'yysp_font_xl';
  const LS_SOUND = 'yysp_sound_on';

  const VERDICT_COLOR = { red: '#C92A1E', yellow: '#B4530A', green: '#1F7A44' };
  const VERDICT_TINT = { red: '#FBE7E2', yellow: '#FCF0DA', green: '#E6F3E8' };
  const VERDICT_SHORT = { red: '危险', yellow: '可疑', green: '未见风险' };
  const SAMPLE_COLOR = { 'demo-red': '#C92A1E', 'demo-yellow': '#E8930C', 'demo-green': '#1F7A44' };

  const ICONS = {
    red: '<svg viewBox="0 0 64 64"><path d="M32 6 60 56H4Z" fill="#C92A1E"/><path d="M32 22v16" stroke="#FFFDF6" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="47" r="3.6" fill="#FFFDF6"/></svg>',
    yellow: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#E8930C"/><path d="M24 25c0-5 4-8 8-8s8 3 8 8c0 6-8 6-8 12" fill="none" stroke="#FFFDF6" stroke-width="5.5" stroke-linecap="round"/><circle cx="32" cy="46" r="3.6" fill="#FFFDF6"/></svg>',
    green: '<svg viewBox="0 0 64 64"><path d="M32 4 8 13v18c0 15 10 25 24 29 14-4 24-14 24-29V13Z" fill="#1F7A44"/><path d="M22 32l7 7 14-15" fill="none" stroke="#FFFDF6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  let currentResult = null;
  let busy = false;
  let soundOn = localStorage.getItem(LS_SOUND) !== '0';
  let speaking = false;

  /* ---------- 朗读 ---------- */
  const synth = window.speechSynthesis || null;
  function pickVoice() {
    if (!synth) return null;
    const vs = synth.getVoices();
    return vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
  }
  function stopSpeak() {
    if (synth) synth.cancel();
    speaking = false;
    updateSpeakBtn();
  }
  function speak(text) {
    if (!synth || !soundOn) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 0.95;
    u.onend = u.onerror = () => { speaking = false; updateSpeakBtn(); };
    speaking = true;
    updateSpeakBtn();
    synth.speak(u);
  }
  function updateSpeakBtn() {
    const btn = $('speakBtn');
    btn.classList.toggle('speaking', speaking);
    $('speakBtnLabel').textContent = speaking ? '停止朗读' : '朗读结果';
  }
  function updateSoundToggle() {
    const btn = $('soundToggle');
    btn.classList.toggle('is-on', soundOn);
    btn.setAttribute('aria-pressed', String(soundOn));
    $('soundToggleLabel').textContent = soundOn ? '朗读：开' : '朗读：关';
    $('soundWaves').style.display = soundOn ? '' : 'none';
  }

  /* ---------- 屏幕切换 ---------- */
  function showHome() {
    stopSpeak();
    $('resultScreen').hidden = true;
    $('homeScreen').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function showResult() {
    $('homeScreen').hidden = true;
    $('resultScreen').hidden = false;
    $('callSetup').hidden = true;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 检测流程 ---------- */
  function runCheck(text) {
    text = (text || '').trim();
    if (!text) {
      const ta = $('msgInput');
      ta.classList.remove('shake');
      void ta.offsetWidth;
      ta.classList.add('shake');
      $('inputWarn').hidden = false;
      ta.focus();
      return;
    }
    if (busy) return;
    busy = true;
    $('inputWarn').hidden = true;
    $('scanOverlay').hidden = false;
    setTimeout(() => {
      const result = detect(text);
      currentResult = result;
      saveHistory(result);
      renderResult(result);
      $('scanOverlay').hidden = true;
      showResult();
      busy = false;
      const v = VERDICTS[result.verdict];
      let speechText = v.speak;
      if (result.hits.length) speechText += '最可疑的一点：' + result.hits[0].rule.e;
      speak(speechText);
    }, 650);
  }

  function renderResult(r) {
    const v = VERDICTS[r.verdict];
    const banner = $('verdictBanner');
    banner.className = 'verdict-banner ' + r.verdict;
    $('verdictIco').innerHTML = ICONS[r.verdict];
    $('verdictWord').textContent = v.word;
    $('verdictTag').textContent = v.tag;
    $('verdictLine').textContent = v.line;

    $('verdictMeta').textContent = r.hits.length
      ? '命中 ' + r.hits.length + ' 类风险话术，原文标红 ' + r.ranges.length + ' 处' +
        (r.topCat ? '，主要集中在「' + CATEGORIES[r.topCat].name + '」' : '')
      : '已用 ' + RULES.length + ' 条规则逐句检查，未命中风险话术';

    $('markedText').innerHTML = highlightHtml(r.text, r.ranges);

    const list = $('explainList');
    list.innerHTML = '';
    const card = $('explainCard');
    if (r.hits.length) {
      card.querySelector('.card-title').textContent = '为什么说它可疑？大白话逐条讲';
      r.hits.forEach((h, i) => {
        const cat = CATEGORIES[h.rule.c];
        const li = document.createElement('li');
        li.className = 'explain-item';
        li.style.animationDelay = Math.min(i * 0.07, 0.6) + 's';
        const phrase = h.phrases[0][2] + (h.phrases.length > 1 ? ' 等' + h.phrases.length + '处' : '');
        li.innerHTML =
          '<div class="explain-body">' +
            '<div class="explain-top">' +
              '<span class="explain-phrase">「' + escapeHtml(phrase) + '」</span>' +
              '<span class="explain-cat" style="--cat-c:' + cat.color + '">' + escapeHtml(cat.name) + '</span>' +
              '<span class="explain-name">' + escapeHtml(h.rule.n) + '</span>' +
            '</div>' +
            '<p class="explain-text">' + escapeHtml(h.rule.e) + '</p>' +
          '</div>';
        list.appendChild(li);
      });
    } else {
      card.querySelector('.card-title').textContent = '检查说明';
      const li = document.createElement('li');
      li.className = 'explain-empty';
      li.textContent = '这条消息没有命中任何已知的诈骗话术。不过规则只能识别常见骗术，凡是提到转钱、验证码的，都请再打电话核实一次。';
      list.appendChild(li);
    }

    const al = $('adviceList');
    al.innerHTML = '';
    v.advice.forEach(a => {
      const li = document.createElement('li');
      li.textContent = a;
      al.appendChild(li);
    });

    updateSpeakBtn();
    updateCallTip();
  }

  /* ---------- 历史记录 ---------- */
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(LS_HISTORY)) || []; }
    catch (e) { return []; }
  }
  function saveHistory(r) {
    let h = loadHistory();
    if (h.length && h[0].text === r.text) { h[0].t = r.time; }
    else {
      h.unshift({ t: r.time, text: r.text, verdict: r.verdict });
      if (h.length > 20) h = h.slice(0, 20);
    }
    try { localStorage.setItem(LS_HISTORY, JSON.stringify(h)); } catch (e) {}
    renderHistory();
  }
  function fmtTime(t) {
    const d = new Date(t);
    const p = (n) => String(n).padStart(2, '0');
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function renderHistory() {
    const h = loadHistory();
    $('historyBlock').hidden = !h.length;
    const ul = $('historyList');
    ul.innerHTML = '';
    h.forEach(item => {
      const li = document.createElement('li');
      li.className = 'history-item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML =
        '<span class="history-dot" style="--dot:' + VERDICT_COLOR[item.verdict] + ';--dot-tint:' + VERDICT_TINT[item.verdict] + '"></span>' +
        '<span class="history-text"><p>' + escapeHtml(item.text) + '</p><small>' + fmtTime(item.t) + '</small></span>' +
        '<span class="history-verdict" style="color:' + VERDICT_COLOR[item.verdict] + '">' + VERDICT_SHORT[item.verdict] + '</span>';
      btn.addEventListener('click', () => { $('msgInput').value = item.text; updateCount(); runCheck(item.text); });
      li.appendChild(btn);
      ul.appendChild(li);
    });
  }

  /* ---------- 示例 & 情景卡 ---------- */
  function renderSamples() {
    const row = $('sampleRow');
    SAMPLES.forEach(s => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn';
      btn.style.setProperty('--sample-c', SAMPLE_COLOR[s.id]);
      btn.innerHTML = '<strong>' + escapeHtml(s.label) + '</strong><small>' + escapeHtml(s.hint) + '</small>';
      btn.addEventListener('click', () => {
        $('msgInput').value = s.text;
        updateCount();
        runCheck(s.text);
      });
      row.appendChild(btn);
    });
  }
  function renderScenes() {
    const wrap = $('sceneList');
    SCENES.forEach(sc => {
      const cat = CATEGORIES[sc.cat];
      const card = document.createElement('div');
      card.className = 'scene-card';
      card.style.setProperty('--scene-c', cat.color);
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'scene-head';
      head.setAttribute('aria-expanded', 'false');
      head.innerHTML =
        '<span class="scene-badge">' + escapeHtml(sc.badge) + '</span>' +
        '<span class="scene-head-text"><strong>' + escapeHtml(sc.title) + '</strong><small>' + escapeHtml(sc.hook) + '</small></span>' +
        '<svg class="scene-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const body = document.createElement('div');
      body.className = 'scene-body';
      body.innerHTML =
        '<ul class="scene-lines">' + sc.lines.map(l => '<li>' + escapeHtml(l) + '</li>').join('') + '</ul>' +
        '<p class="scene-tip">' + escapeHtml(sc.tip) + '</p>';
      const tryBtn = document.createElement('button');
      tryBtn.type = 'button';
      tryBtn.className = 'mini-btn scene-try';
      tryBtn.textContent = '试试查一条这类短信';
      tryBtn.addEventListener('click', () => {
        $('msgInput').value = sc.sample;
        updateCount();
        runCheck(sc.sample);
      });
      body.appendChild(tryBtn);
      head.addEventListener('click', () => {
        const open = card.classList.toggle('open');
        head.setAttribute('aria-expanded', String(open));
      });
      card.appendChild(head);
      card.appendChild(body);
      wrap.appendChild(card);
    });
  }

  /* ---------- 拨号 ---------- */
  function getPhone() { return (localStorage.getItem(LS_PHONE) || '').trim(); }
  function updateCallTip() {
    const p = getPhone();
    $('callTip').innerHTML = p
      ? '已保存子女号码：<strong>' + escapeHtml(p) + '</strong>。修改后点「保存并拨打」。'
      : '第一次使用请先填号码，之后点「拨给子女问问」就会直接拨打。';
  }
  function dial(p) { window.location.href = 'tel:' + p.replace(/[^\d+]/g, ''); }

  /* ---------- Canvas 分享卡 ---------- */
  function wrapLines(ctx, text, maxW, maxLines) {
    const lines = [];
    let line = '';
    for (const ch of text) {
      if (ch === '\n') { lines.push(line); line = ''; continue; }
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
      if (maxLines && lines.length >= maxLines) break;
    }
    if (line && (!maxLines || lines.length < maxLines)) lines.push(line);
    if (maxLines && lines.length >= maxLines) {
      const consumed = lines.join('').length;
      if (consumed < text.replace(/\n/g, '').length) {
        let last = lines[maxLines - 1];
        while (ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
        lines[maxLines - 1] = last + '…';
      }
    }
    return lines;
  }

  function buildShareCard(r) {
    const W = 750, PAD = 48, CW = W - PAD * 2;
    const scale = 2;
    const meas = document.createElement('canvas').getContext('2d');
    const F = (size, weight) => (weight || '') + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';

    meas.font = F(26);
    const textLines = wrapLines(meas, r.text, CW - 48, 6);
    const topHits = r.hits.slice(0, 3);
    const hitBlocks = topHits.map(h => {
      meas.font = F(24);
      return {
        head: '「' + h.phrases[0][2] + '」 ' + h.rule.n,
        lines: wrapLines(meas, h.rule.e, CW - 76, 3)
      };
    });
    const v = VERDICTS[r.verdict];
    meas.font = F(25);
    const adviceLines = v.advice.map(a => wrapLines(meas, '✓ ' + a, CW - 48, 1)[0]);

    let H = 0;
    H += 118;                                  // 品牌栏
    H += 44 + 150;                             // 给子女看看 + 结论块
    H += 36 + 40 + textLines.length * 40 + 40; // 原文卡
    if (hitBlocks.length) {
      H += 46;
      hitBlocks.forEach(b => { H += 42 + b.lines.length * 36 + 26; });
    }
    H += 46 + adviceLines.length * 42 + 30;    // 建议
    H += 96;                                   // 页脚

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // 背景
    ctx.fillStyle = '#FBF3E4';
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, 'rgba(20,97,74,0.07)');
    grad.addColorStop(1, 'rgba(232,147,12,0.07)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    let y = 0;
    // 品牌栏
    ctx.fillStyle = '#0C4534';
    ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#E8930C';
    ctx.fillRect(0, 114, W, 4);
    // 盾牌
    ctx.save();
    ctx.translate(PAD, 30);
    ctx.scale(0.9, 0.9);
    ctx.beginPath();
    ctx.moveTo(32, 4); ctx.lineTo(8, 13); ctx.lineTo(8, 31);
    ctx.bezierCurveTo(8, 46, 18, 56, 32, 60);
    ctx.bezierCurveTo(46, 56, 56, 46, 56, 31);
    ctx.lineTo(56, 13); ctx.closePath();
    ctx.strokeStyle = '#F2C879'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, 32); ctx.lineTo(29, 39); ctx.lineTo(43, 24);
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#F6EFDD';
    ctx.font = F(36, 'bold');
    ctx.fillText('一眼识骗', PAD + 76, 62);
    ctx.font = F(22);
    ctx.fillStyle = 'rgba(246,239,221,0.8)';
    ctx.fillText('帮爸妈看一眼 · 本地检测', PAD + 76, 94);
    ctx.font = F(22, 'bold');
    ctx.fillStyle = '#F2C879';
    ctx.textAlign = 'right';
    ctx.fillText('给子女看看', W - PAD, 62);
    ctx.textAlign = 'left';
    y = 118 + 44;

    // 结论块
    const vc = VERDICT_COLOR[r.verdict];
    ctx.fillStyle = VERDICT_TINT[r.verdict];
    roundRect(ctx, PAD, y, CW, 150, 20);
    ctx.fill();
    ctx.strokeStyle = vc; ctx.lineWidth = 4;
    roundRect(ctx, PAD, y, CW, 150, 20);
    ctx.stroke();
    ctx.fillStyle = vc;
    ctx.font = F(58, 'bold');
    ctx.fillText(v.word.replace(/\s/g, ''), PAD + 36, y + 78);
    ctx.font = F(26, 'bold');
    ctx.fillText(v.tag, PAD + 36, y + 122);
    ctx.textAlign = 'right';
    ctx.font = F(24);
    ctx.fillStyle = '#6B5B49';
    ctx.fillText(r.hits.length ? '命中 ' + r.hits.length + ' 类风险话术' : '未命中风险话术', W - PAD - 36, y + 122);
    ctx.textAlign = 'left';
    y += 150 + 36;

    // 原文
    ctx.fillStyle = '#2B2118';
    ctx.font = F(26, 'bold');
    ctx.fillText('收到的消息原文', PAD, y + 26);
    y += 40;
    ctx.fillStyle = '#FFFDF6';
    roundRect(ctx, PAD, y, CW, textLines.length * 40 + 32, 16);
    ctx.fill();
    ctx.strokeStyle = '#E4D5BC'; ctx.lineWidth = 2;
    roundRect(ctx, PAD, y, CW, textLines.length * 40 + 32, 16);
    ctx.stroke();
    ctx.font = F(26);
    ctx.fillStyle = '#2B2118';
    textLines.forEach((l, i) => ctx.fillText(l, PAD + 24, y + 24 + 32 + i * 40 - 8));
    y += textLines.length * 40 + 40;

    // 命中话术
    if (hitBlocks.length) {
      ctx.fillStyle = '#2B2118';
      ctx.font = F(26, 'bold');
      ctx.fillText('可疑在哪（大白话）', PAD, y + 26);
      y += 46;
      hitBlocks.forEach(b => {
        ctx.fillStyle = '#C92A1E';
        ctx.fillRect(PAD, y + 4, 8, 28);
        ctx.font = F(25, 'bold');
        ctx.fillText(b.head, PAD + 24, y + 27);
        y += 42;
        ctx.font = F(24);
        ctx.fillStyle = '#4A3D2F';
        b.lines.forEach((l, i) => ctx.fillText(l, PAD + 24, y + 24 + i * 36));
        y += b.lines.length * 36 + 26;
      });
    }

    // 建议
    ctx.fillStyle = '#0C4534';
    ctx.font = F(26, 'bold');
    ctx.fillText('给爸妈的提醒', PAD, y + 26);
    y += 46;
    ctx.font = F(25, 'bold');
    adviceLines.forEach((l, i) => {
      ctx.fillStyle = '#14614A';
      ctx.fillText(l, PAD + 8, y + 26 + i * 42);
    });
    y += adviceLines.length * 42 + 30;

    // 页脚
    ctx.strokeStyle = '#E4D5BC'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
    ctx.font = F(21);
    ctx.fillStyle = '#6B5B49';
    const d = new Date(r.time);
    const p2 = (n) => String(n).padStart(2, '0');
    ctx.fillText(d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' · 全程本地检测，内容未上传', PAD, y + 38);
    ctx.font = F(21, 'bold');
    ctx.fillStyle = '#9E1F15';
    ctx.fillText('遇到诈骗请拨打 96110 / 110', PAD, y + 72);

    return canvas;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function openShare() {
    if (!currentResult) return;
    const canvas = buildShareCard(currentResult);
    const url = canvas.toDataURL('image/png');
    $('shareImg').src = url;
    $('shareDownload').href = url;
    $('shareModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeShare() {
    $('shareModal').hidden = true;
    document.body.style.overflow = '';
  }

  /* ---------- 输入辅助 ---------- */
  function updateCount() {
    const n = $('msgInput').value.trim().length;
    $('charCount').textContent = n ? '已输入 ' + n + ' 字' : '';
    if (n) $('inputWarn').hidden = true;
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    $('checkBtn').addEventListener('click', () => runCheck($('msgInput').value));
    $('msgInput').addEventListener('input', updateCount);
    $('clearBtn').addEventListener('click', () => {
      $('msgInput').value = '';
      updateCount();
      $('msgInput').focus();
    });
    $('pasteBtn').addEventListener('click', async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (t) { $('msgInput').value = t; updateCount(); }
        else { $('inputWarn').textContent = '剪贴板是空的。请先复制短信，或长按输入框手动粘贴。'; $('inputWarn').hidden = false; }
      } catch (e) {
        $('inputWarn').textContent = '浏览器不允许自动读取剪贴板，请长按输入框选「粘贴」。';
        $('inputWarn').hidden = false;
        $('msgInput').focus();
      }
    });

    $('againBtn').addEventListener('click', showHome);
    $('brandHome').addEventListener('click', (e) => { e.preventDefault(); showHome(); });

    $('speakBtn').addEventListener('click', () => {
      if (!synth) return;
      if (speaking) { stopSpeak(); return; }
      if (!soundOn) { soundOn = true; localStorage.setItem(LS_SOUND, '1'); updateSoundToggle(); }
      if (!currentResult) return;
      const v = VERDICTS[currentResult.verdict];
      let t = v.speak;
      currentResult.hits.slice(0, 3).forEach((h, i) => { t += '第' + (i + 1) + '点，' + h.rule.e; });
      speak(t);
    });
    if (!synth) {
      $('speakBtn').disabled = true;
      $('speakBtnLabel').textContent = '此浏览器不支持朗读';
    }

    $('soundToggle').addEventListener('click', () => {
      soundOn = !soundOn;
      localStorage.setItem(LS_SOUND, soundOn ? '1' : '0');
      if (!soundOn) stopSpeak();
      updateSoundToggle();
    });

    $('fontToggle').addEventListener('click', () => {
      const xl = document.documentElement.classList.toggle('xl');
      localStorage.setItem(LS_FONT, xl ? '1' : '0');
      $('fontToggle').classList.toggle('is-on', xl);
      $('fontToggle').setAttribute('aria-pressed', String(xl));
      $('fontToggleLabel').textContent = xl ? '标准字' : '特大字';
    });

    $('callBtn').addEventListener('click', () => {
      const p = getPhone();
      $('callSetup').hidden = false;
      $('childPhone').value = p;
      updateCallTip();
      if (p) dial(p);
      else $('childPhone').focus();
      $('callSetup').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('savePhone').addEventListener('click', () => {
      const raw = $('childPhone').value.trim();
      const digits = raw.replace(/[^\d]/g, '');
      if (digits.length < 5 || digits.length > 20) {
        $('callTip').innerHTML = '<strong style="color:#9E1F15">号码看起来不对，请检查后再保存。</strong>';
        $('childPhone').focus();
        return;
      }
      localStorage.setItem(LS_PHONE, raw);
      updateCallTip();
      dial(raw);
    });

    $('shareBtn').addEventListener('click', openShare);
    $('shareClose').addEventListener('click', closeShare);
    $('shareDone').addEventListener('click', closeShare);
    $('shareModal').addEventListener('click', (e) => { if (e.target === $('shareModal')) closeShare(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('shareModal').hidden) closeShare();
    });

    $('historyClear').addEventListener('click', () => {
      localStorage.removeItem(LS_HISTORY);
      renderHistory();
    });

    window.addEventListener('beforeunload', stopSpeak);
  }

  /* ---------- 启动 ---------- */
  function init() {
    if (localStorage.getItem(LS_FONT) === '1') {
      document.documentElement.classList.add('xl');
      $('fontToggle').classList.add('is-on');
      $('fontToggle').setAttribute('aria-pressed', 'true');
      $('fontToggleLabel').textContent = '标准字';
    }
    updateSoundToggle();
    $('ruleCountText').textContent = RULE_COUNT_TEXT;
    renderSamples();
    renderScenes();
    renderHistory();
    updateCallTip();
    bind();
    if (synth && synth.onvoiceschanged !== undefined) synth.getVoices();
  }
  init();
})();
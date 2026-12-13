(() => {
  "use strict";

  const mounted = new WeakSet();
  const tools = [
    ["json", "JSON", "JSON 工作台", "整理、校验 JSON 并查看数据结构。", setupJson],
    ["time", "时间戳", "时间戳转换", "在 Unix 时间戳与浏览器本地时间之间转换。", setupTime],
    ["regex", "正则测试", "正则表达式测试", "实时查看 JavaScript 正则的匹配位置。", setupRegex],
    ["color", "颜色", "颜色转换器", "转换 HEX、RGB 和 HSL，查看黑白文字的对比度。", setupColor],
    ["codec", "编解码", "Base64 与 URL 编解码", "使用 UTF-8 处理中文、emoji 和其他 Unicode 文本。", setupCodec],
    ["mock", "Mock 数据", "测试地址与 Mock 数据", "以下为合成样例，仅用于软件开发与表单测试。", setupMock],
  ];

  const styles = `
    #devToolboxRoot .dt-shell { color: var(--text); line-height: 1.5; min-width: 0; }
    #devToolboxRoot .dt-shell * { box-sizing: border-box; }
    #devToolboxRoot .dt-shell [hidden] { display: none !important; }
    #devToolboxRoot .dt-heading { margin: 0 0 16px; font-size: clamp(1.35rem, 3vw, 1.85rem); }
    #devToolboxRoot .dt-workspace { border: 1px solid var(--border); border-radius: 16px; background: var(--surface); }
    #devToolboxRoot .dt-tabs { display: flex; gap: 4px; overflow-x: auto; padding: 7px 9px 0; border-bottom: 1px solid var(--border); }
    #devToolboxRoot .dt-tabs [role="tab"] { flex: 0 0 auto; border-color: transparent; border-radius: 7px 7px 0 0;
      background: transparent; color: var(--text-muted); white-space: nowrap; padding-inline: 14px; }
    #devToolboxRoot .dt-tabs [aria-selected="true"] { background: var(--surface-strong); color: var(--text);
      box-shadow: inset 0 -2px var(--accent); font-weight: 700; }
    #devToolboxRoot .dt-panel { padding: clamp(14px, 3vw, 26px); }
    #devToolboxRoot .dt-panel h3 { margin: 0; font-size: 1.2rem; }
    #devToolboxRoot .dt-description { margin: 4px 0 18px; color: var(--text-muted); }
    #devToolboxRoot .dt-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    #devToolboxRoot .dt-grid > *, #devToolboxRoot .dt-field { min-width: 0; }
    #devToolboxRoot .dt-field { display: grid; align-content: start; gap: 5px; }
    #devToolboxRoot .dt-label { font-size: .875rem; font-weight: 600; }
    #devToolboxRoot .dt-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    #devToolboxRoot .dt-actions { margin-block: 14px; }
    #devToolboxRoot .dt-stack { display: grid; gap: 12px; }
    #devToolboxRoot .dt-shell :is(button, input, select, textarea) { margin: 0; color: var(--text); font: inherit;
      border: 1px solid var(--border); border-radius: 8px; background: var(--surface-strong); }
    #devToolboxRoot .dt-shell button { padding: 7px 11px; cursor: pointer;
      transition: background .22s ease, border-color .22s ease, color .22s ease, box-shadow .22s ease, transform .18s ease; }
    #devToolboxRoot .dt-shell button:hover { border-color: var(--accent); }
    #devToolboxRoot .dt-shell button.dt-primary { border-color: var(--accent); font-weight: 700; }
    #devToolboxRoot .dt-shell button.dt-copied {
      border-color: var(--success, #2f8a4c) !important;
      background: rgba(62, 154, 87, .16) !important;
      color: var(--success, #2f8a4c) !important;
      font-weight: 800;
      box-shadow: 0 0 0 3px rgba(62, 154, 87, .16);
      transform: scale(1.035);
    }
    #devToolboxRoot .dt-shell [data-dt^="preset-"] {
      border-radius: 999px; padding-inline: 12px; font-size: .82rem;
    }
    #devToolboxRoot .dt-shell [data-dt^="preset-"].is-active {
      border-color: var(--accent); background: var(--accent); color: #fffaf4; font-weight: 700;
    }
    #devToolboxRoot .dt-shell :is(input, select, textarea):not([type="checkbox"]) { width: 100%; padding: 8px 10px; }
    #devToolboxRoot .dt-shell input[type="checkbox"] { accent-color: var(--accent); }
    #devToolboxRoot .dt-shell select.dt-region { width: auto; }
    #devToolboxRoot .dt-shell textarea { min-height: 158px; resize: vertical; display: block; }
    #devToolboxRoot .dt-shell :is(input, textarea)[readonly] { background: var(--bg); }
    #devToolboxRoot .dt-shell :is(button, input, select, textarea, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    #devToolboxRoot .dt-tabs [role="tab"]:focus-visible { outline-offset: -3px; }
    #devToolboxRoot .dt-shell [aria-invalid="true"] { border-color: var(--accent); }
    #devToolboxRoot .dt-shell .dt-mono { font-family: ui-monospace, Consolas, monospace; font-variant-numeric: tabular-nums; }
    #devToolboxRoot .dt-block { padding: 12px; margin: 0; border: 1px solid var(--border); border-radius: 8px;
      background: var(--bg); overflow: auto; overflow-wrap: anywhere; }
    #devToolboxRoot .dt-status { margin: 8px 0; color: var(--text-muted); overflow-wrap: anywhere; }
    #devToolboxRoot .dt-status:empty { display: none; }
    #devToolboxRoot :is(.dt-tree, .dt-matches) { max-height: 270px; overflow: auto; }
    #devToolboxRoot .dt-tree summary { cursor: pointer; }
    #devToolboxRoot .dt-branch { margin-inline-start: 9px; padding-inline-start: 10px; border-inline-start: 1px solid var(--border); }
    #devToolboxRoot .dt-preview { min-height: 88px; max-height: 260px; white-space: pre-wrap; }
    #devToolboxRoot .dt-preview mark { color: var(--text); background: var(--surface-strong); box-shadow: inset 0 -2px var(--accent); }
    #devToolboxRoot .dt-matches { margin: 8px 0 0; padding-inline-start: 26px; overflow-wrap: anywhere; }
    #devToolboxRoot .dt-clock { font-size: clamp(1.05rem, 3vw, 1.4rem); padding-block: 8px; }
    #devToolboxRoot .dt-swatch { min-height: 120px; border: 1px solid var(--border); border-radius: 8px;
      display: flex; justify-content: center; align-items: center; gap: 18px; flex-wrap: wrap; padding: 12px; }
    #devToolboxRoot .dt-shell input[type="color"] { height: 46px; padding: 4px; cursor: pointer; }
    #devToolboxRoot .dt-record { margin: 0; min-width: 0; }
    #devToolboxRoot .dt-record legend { color: var(--text-muted); padding-inline: 5px; }
    #devToolboxRoot .dt-shell .dt-value { width: 100%; text-align: start; overflow-wrap: anywhere; }
    @media (max-width: 720px) {
      #devToolboxRoot .dt-grid { grid-template-columns: minmax(0, 1fr); }
    }
  `;

  function toast(message) {
    if (typeof window.showToast === "function") window.showToast(message);
  }

  function playChime(kind) {
    try {
      const audio = window.CapybaraArcadeAudio;
      if (audio && typeof audio.playUiChime === "function") audio.playUiChime(kind);
    } catch {
      // 提示音是锦上添花，音频上下文不可用时静默忽略。
    }
  }

  const copyTimers = new WeakMap();

  function restoreCopied(button) {
    if (!button) return;
    const timer = copyTimers.get(button);
    if (timer) {
      clearTimeout(timer);
      copyTimers.delete(button);
    }
    button.classList.remove("dt-copied");
    if (button.dataset.dtLabel !== undefined) {
      button.textContent = button.dataset.dtLabel;
      delete button.dataset.dtLabel;
    }
    if (button.dataset.dtAria !== undefined) {
      if (button.dataset.dtAria) button.setAttribute("aria-label", button.dataset.dtAria);
      else button.removeAttribute("aria-label");
      delete button.dataset.dtAria;
    }
  }

  function flashCopied(button) {
    if (!button) return;
    const previous = copyTimers.get(button);
    if (previous) clearTimeout(previous);
    if (button.dataset.dtLabel === undefined) button.dataset.dtLabel = button.textContent;
    if (button.dataset.dtAria === undefined) button.dataset.dtAria = button.getAttribute("aria-label") || "";
    button.textContent = "✓ 已复制";
    button.setAttribute("aria-label", "已复制到剪贴板");
    button.classList.add("dt-copied");
    const timer = window.setTimeout(() => {
      copyTimers.delete(button);
      restoreCopied(button);
    }, 1500);
    copyTimers.set(button, timer);
  }

  async function copy(text, label = "内容", trigger = null) {
    if (!text) return toast("暂无可复制的内容");
    if (trigger) {
      flashCopied(trigger);
      playChime("success");
    }
    try {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const lastFocus = document.activeElement;
        const field = document.createElement("textarea");
        field.value = text;
        field.readOnly = true;
        field.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
        document.body.append(field);
        try {
          field.select();
          if (!document.execCommand("copy")) throw new Error();
        } finally {
          field.remove();
          lastFocus?.focus({ preventScroll: true });
        }
      }
      toast(`已复制${label}`);
    } catch {
      restoreCopied(trigger);
      toast("复制失败，请手动选中内容复制");
    }
  }

  function button(action, label, primary = false) {
    return `<button type="button" data-dt="${action}"${primary ? ' class="dt-primary"' : ""}>${label}</button>`;
  }

  function field(label, control) {
    return `<label class="dt-field"><span class="dt-label">${label}</span>${control}</label>`;
  }

  function by(panel, key) {
    return panel.querySelector(`[data-dt="${key}"]`);
  }

  function onClick(panel, key, callback) {
    by(panel, key).addEventListener("click", callback);
  }

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  function initDevToolbox() {
    const root = document.getElementById("devToolboxRoot");
    if (!root || mounted.has(root)) return;
    root.innerHTML = `
      <style>${styles}</style>
      <div class="dt-shell">
        <h2 class="dt-heading">🧰 软工开发小工具箱</h2>
        <div class="dt-workspace">
          <div class="dt-tabs" role="tablist" aria-label="开发工具">
            ${tools.map(([key, label]) => `
              <button type="button" role="tab" id="dt-tab-${key}" aria-controls="dt-panel-${key}"
                aria-selected="false" tabindex="-1">${label}</button>`).join("")}
          </div>
          ${tools.map(([key, , title, description]) => `
            <section class="dt-panel" id="dt-panel-${key}" role="tabpanel" aria-labelledby="dt-tab-${key}" hidden>
              <h3>${title}</h3><p class="dt-description">${description}</p><div data-dt="body"></div>
            </section>`).join("")}
        </div>
      </div>`;
    const panels = [...root.querySelectorAll('[role="tabpanel"]')];
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const initialized = new Set();
    function select(index) {
      tabs.forEach((tab, i) => {
        tab.setAttribute("aria-selected", String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (!initialized.has(index)) {
        tools[index][4](by(panels[index], "body"));
        initialized.add(index);
      }
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => select(index));
      tab.addEventListener("keydown", (event) => {
        const next = {
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next);
        tabs[next].focus();
      });
    });
    select(0);
    mounted.add(root);
  }

  function formatJson(tokens) {
    let depth = 0;
    return tokens.map((token, i) => {
      const previous = tokens[i - 1];
      const closing = token === "}" || token === "]";
      const afterOpening = previous === "{" || previous === "[";
      if (closing) depth--;
      const lineBreak = closing !== afterOpening || previous === ",";
      const separator = lineBreak ? `\n${"  ".repeat(depth)}` : previous === ":" ? " " : "";
      if (token === "{" || token === "[") depth++;
      return separator + token;
    }).join("");
  }

  function jsonStats(value) {
    const counts = { objects: 0, arrays: 0, keys: 0, leaves: 0, depth: 0 };
    const stack = [[value, 0]];
    while (stack.length) {
      const [current, depth] = stack.pop();
      counts.depth = Math.max(counts.depth, depth);
      if (current === null || typeof current !== "object") {
        counts.leaves++;
        continue;
      }
      const keys = Object.keys(current);
      if (Array.isArray(current)) counts.arrays++;
      else {
        counts.objects++;
        counts.keys += keys.length;
      }
      keys.forEach((key) => stack.push([current[key], depth + 1]));
    }
    return counts;
  }

  function jsonTree(label, value, expanded = false) {
    if (value === null || typeof value !== "object") {
      const text = typeof value === "number" ? String(value) : JSON.stringify(value);
      return node("div", `${label}  ${text}`);
    }
    const array = Array.isArray(value);
    const keys = Object.keys(value);
    const details = node("details");
    details.append(node("summary", label + (array ? `  [${keys.length}]` : `  {${keys.length}}`)));
    function fill() {
      const branch = node("div", undefined, "dt-branch");
      keys.slice(0, 200).forEach((key) => {
        branch.append(jsonTree(array ? `[${key}]` : JSON.stringify(key), value[key]));
      });
      if (keys.length > 200) branch.append(node("div", `另有 ${keys.length - 200} 项，完整内容见输入。`));
      details.append(branch);
    }
    if (expanded) {
      details.open = true;
      fill();
    } else {
      details.addEventListener("toggle", function onOpen() {
        if (!details.open) return;
        details.removeEventListener("toggle", onOpen);
        fill();
      });
    }
    return details;
  }

  const JSON_EXAMPLE = {
    project: "capybara-nest",
    version: "1.0.0",
    offline: true,
    maintainers: [
      { name: "噜噜", role: "前端开发", skills: ["JavaScript", "CSS", "Web Speech"] },
      { name: "水豚", role: "产品设计", skills: ["Figma", "交互设计"] },
    ],
    metrics: { stars: 128, issues: 3, coverage: 0.92, updatedAt: "2026-05-20" },
    features: ["JSON 格式化", "时间戳转换", "正则测试", "Mock 数据"],
  };

  function setupJson(panel) {
    panel.innerHTML = `
      <div class="dt-grid">
        ${field("输入 JSON", '<textarea class="dt-mono" data-dt="input" spellcheck="false" placeholder=\'{"name":"水豚","items":[1,2]}\'></textarea>')}
        ${field("输出 JSON", '<textarea class="dt-mono" data-dt="output" readonly></textarea>')}
      </div>
      <div class="dt-row dt-actions">${button("format", "格式化", true)}${button("compact", "压缩")}${button("validate", "校验语法")}${button("example", "📋 填入示例 JSON")}${button("copy", "复制输出")}</div>
      <p class="dt-status" data-dt="status" role="status"></p>
      <div class="dt-block dt-tree dt-mono" data-dt="tree" aria-label="JSON 结构树" hidden></div>`;
    const input = by(panel, "input");
    const output = by(panel, "output");
    const status = by(panel, "status");
    const tree = by(panel, "tree");
    function reset() {
      output.value = status.textContent = "";
      tree.hidden = true;
      tree.replaceChildren();
    }
    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      reset();
    });
    function run(mode) {
      try {
        if (!input.value.trim()) throw new Error("请输入 JSON");
        const value = JSON.parse(input.value);
        const counts = jsonStats(value);
        if (mode !== "validate") {
          // Keep the original number lexemes, duplicate keys and string escapes in the output.
          const tokens = input.value.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\]:,]|[^\s{}\[\]:,]+/g);
          output.value = mode === "compact" ? tokens.join("") : formatJson(tokens);
        }
        const message = { format: "JSON 已格式化", compact: "JSON 已压缩", validate: "JSON 语法有效" }[mode];
        status.textContent = `${message} · 对象 ${counts.objects} · 数组 ${counts.arrays} · 键 ${counts.keys} · 叶子 ${counts.leaves} · 深度 ${counts.depth}`;
        tree.replaceChildren(jsonTree("根", value, true));
        tree.hidden = false;
        input.removeAttribute("aria-invalid");
        toast(message);
      } catch (error) {
        reset();
        input.setAttribute("aria-invalid", "true");
        status.textContent = `JSON 校验失败：${error.message}`;
        toast(status.textContent);
      }
    }
    ["format", "compact", "validate"].forEach((mode) => onClick(panel, mode, () => run(mode)));
    onClick(panel, "example", () => {
      input.value = JSON.stringify(JSON_EXAMPLE, null, 2);
      input.removeAttribute("aria-invalid");
      run("format");
    });
    onClick(panel, "copy", (event) => copy(output.value, "JSON", event.currentTarget));
  }

  function localDateText(date) {
    const pad = (number, size = 2) => String(number).padStart(size, "0");
    const year = date.getFullYear();
    const signedYear = year < 0 || year > 9999 ? (year < 0 ? "-" : "+") + pad(Math.abs(year), 6) : pad(year, 4);
    return signedYear + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds()) +
      "." + pad(date.getMilliseconds(), 3);
  }

  function parseLocalDate(value) {
    const match = /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value.trim());
    if (!match) throw new Error("请输入 YYYY-MM-DD HH:mm:ss.SSS，秒及毫秒可省略");
    const [, year, month, day, hour, minute, second = "00", fraction = ""] = match;
    const canonical = `${year}-${month}-${day} ${hour}:${minute}:${second}.${fraction.padEnd(3, "0")}`;
    const date = new Date(canonical.replace(" ", "T"));
    if (!Number.isFinite(date.getTime()) || localDateText(date) !== canonical) {
      throw new Error("该日期或时刻在当前时区无效");
    }
    return date;
  }

  function secondsText(milliseconds) {
    const value = Math.abs(milliseconds);
    const fraction = String(value % 1000).padStart(3, "0").replace(/0+$/, "");
    return (milliseconds < 0 ? "-" : "") + Math.floor(value / 1000) + (fraction ? "." + fraction : "");
  }

  function setupTime(panel) {
    panel.innerHTML = `
      <div class="dt-stack">
        <div>
          <div class="dt-label" data-dt="zone"></div>
          <div class="dt-clock dt-mono" data-dt="clock"></div>
          <div class="dt-row">${button("now", "填入当前时间")}${button("now-s", "复制当前秒")}${button("now-ms", "复制当前毫秒")}</div>
        </div>
        <div class="dt-grid">
          <div class="dt-stack">
            ${field("Unix 时间戳", '<input class="dt-mono" inputmode="decimal" data-dt="stamp" placeholder="1700000000">')}
            ${field("输入单位", '<select data-dt="unit"><option value="s">秒</option><option value="ms">毫秒</option></select>')}
            <div class="dt-row">${button("to-local", "转为本地时间", true)}</div>
          </div>
          <div class="dt-stack">
            ${field("本地时间", '<input class="dt-mono" data-dt="local" placeholder="2026-01-01 12:00:00.000">')}
            <div class="dt-row">${button("to-stamp", "转为时间戳", true)}${button("copy-local", "复制本地时间")}</div>
          </div>
        </div>
        <div class="dt-grid">
          ${field("秒时间戳", '<input class="dt-mono" readonly data-dt="seconds">')}
          ${field("毫秒时间戳", '<input class="dt-mono" readonly data-dt="milliseconds">')}
        </div>
        <div class="dt-row">${button("copy-s", "复制秒")}${button("copy-ms", "复制毫秒")}</div>
      </div>
      <p class="dt-status" data-dt="status" role="status"></p>`;
    const stamp = by(panel, "stamp");
    const unit = by(panel, "unit");
    const local = by(panel, "local");
    const seconds = by(panel, "seconds");
    const milliseconds = by(panel, "milliseconds");
    const status = by(panel, "status");
    const clock = by(panel, "clock");
    by(panel, "zone").textContent = `本地时钟 · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
    function tick() {
      if (!panel.isConnected) {
        clearInterval(timer);
      } else if (clock.getClientRects().length) {
        clock.textContent = localDateText(new Date()).slice(0, -4);
      }
    }
    const timer = setInterval(tick, 500);
    tick();

    function update(date, message) {
      const epoch = date.getTime();
      if (!Number.isFinite(epoch)) throw new Error("时间戳超出有效范围");
      local.value = localDateText(date);
      seconds.value = secondsText(epoch);
      milliseconds.value = String(epoch);
      stamp.value = unit.value === "s" ? seconds.value : milliseconds.value;
      stamp.removeAttribute("aria-invalid");
      local.removeAttribute("aria-invalid");
      status.textContent = message;
      toast(message);
    }
    function convert(input, callback) {
      try {
        callback();
      } catch (error) {
        input.setAttribute("aria-invalid", "true");
        seconds.value = milliseconds.value = "";
        status.textContent = error.message;
        toast(error.message);
      }
    }
    [stamp, local, unit].forEach((input) => input.addEventListener("input", () => {
      stamp.removeAttribute("aria-invalid");
      local.removeAttribute("aria-invalid");
      seconds.value = milliseconds.value = status.textContent = "";
    }));
    onClick(panel, "to-local", () => convert(stamp, () => {
      const isSeconds = unit.value === "s";
      const parts = /^([+-]?)(\d+)(?:\.(\d{1,3}))?$/.exec(stamp.value.trim());
      if (!parts || (!isSeconds && parts[3])) {
        throw new Error(isSeconds ? "请输入秒数，小数最多三位" : "请输入整数毫秒数");
      }
      const [, sign, whole, fraction = ""] = parts;
      const epoch = isSeconds ? Number(whole) * 1000 + Number(fraction.padEnd(3, "0")) : Number(whole);
      update(new Date(sign === "-" ? -epoch : epoch), "已转换为本地时间");
    }));
    onClick(panel, "to-stamp", () => convert(local, () => update(parseLocalDate(local.value), "已转换为时间戳")));
    onClick(panel, "now", () => update(new Date(), "已填入当前时间"));
    onClick(panel, "now-s", (event) => copy(String(Math.floor(Date.now() / 1000)), "当前秒时间戳", event.currentTarget));
    onClick(panel, "now-ms", (event) => copy(String(Date.now()), "当前毫秒时间戳", event.currentTarget));
    onClick(panel, "copy-local", (event) => copy(local.value, "本地时间", event.currentTarget));
    onClick(panel, "copy-s", (event) => copy(seconds.value, "秒时间戳", event.currentTarget));
    onClick(panel, "copy-ms", (event) => copy(milliseconds.value, "毫秒时间戳", event.currentTarget));
  }

  const regexPresets = [
    ["手机号", String.raw`^1[3-9]\d{9}$`,
      "13800138000\n13912345678\n19900001234\n12345\n+8613700137000", "gm"],
    ["邮箱", String.raw`^[^\s@]+@[^\s@]+\.[^\s@]+$`,
      "lulu@example.com\nHELLO.WORLD+CET4@mail.example.cn\nnot-an-email\n@missing-user.com", "gmi"],
    ["URL", String.raw`^https?://[^\s/$.?#][^\s]*$`,
      "https://capybara.example.com/docs?page=2\nhttp://localhost:3000\nftp://files.example.com\nwww.example.com", "gm"],
    ["日期 YYYY-MM-DD", String.raw`^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$`,
      "2026-03-01\n2026-04-15\n2025-12-31\n2026-13-40\n2026-2-9", "gm"],
    ["学号", String.raw`^\d{8,12}$`,
      "2023123456\n20240101\n1234567\n202400000001", "gm"],
    ["IPv4", String.raw`^(?:(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)$`,
      "192.168.1.1\n10.0.0.254\n256.1.1.1\n192.168.1", "gm"],
  ];

  function regexWorker() {
    self.onmessage = ({ data: { pattern, flags, source } }) => {
      try {
        const regex = new RegExp(pattern, flags);
        const matches = [];
        let truncated = false;
        let match;
        while ((match = regex.exec(source))) {
          if (matches.length === 300) {
            truncated = true;
            break;
          }
          matches.push([match.index, match[0].length]);
          if (!regex.global) break;
          if (match[0] === "") regex.lastIndex++;
        }
        self.postMessage({ matches, truncated });
      } catch (error) {
        self.postMessage({ error: error.message });
      }
    };
  }

  function setupRegex(panel) {
    panel.innerHTML = `
      <div class="dt-stack">
        ${field("表达式（无需斜杠分隔符）", '<input class="dt-mono" data-dt="pattern" spellcheck="false" placeholder="\\\\d+" maxlength="4000">')}
        <div class="dt-row" role="group" aria-label="正则标志">
          <label><input type="checkbox" value="g" checked> g 全局</label>
          <label><input type="checkbox" value="i"> i 忽略大小写</label>
          <label><input type="checkbox" value="m"> m 多行</label>
        </div>
        <div class="dt-row" role="group" aria-label="常用正则芯片（自动填入表达式与测试样例）">
          ${regexPresets.map(([label], index) => button(`preset-${index}`, label)).join("")}
        </div>
        ${field("测试文本", '<textarea class="dt-mono" data-dt="source" maxlength="100000" spellcheck="false"></textarea>')}
        <div>
          <div class="dt-label">匹配预览</div>
          <pre class="dt-block dt-preview dt-mono" data-dt="preview"></pre>
          <p class="dt-status" data-dt="status" role="status"></p>
          <ol class="dt-matches dt-mono" data-dt="matches" aria-label="匹配列表"></ol>
        </div>
      </div>`;
    const pattern = by(panel, "pattern");
    const source = by(panel, "source");
    const checks = [...panel.querySelectorAll('input[type="checkbox"]')];
    const preview = by(panel, "preview");
    const list = by(panel, "matches");
    const status = by(panel, "status");
    let worker;
    let debounce;
    let timeout;

    function stop() {
      clearTimeout(timeout);
      worker?.terminate();
      worker = undefined;
    }

    function reportError(message) {
      status.textContent = message;
      toast(message);
    }

    function highlight(text, matches, truncated) {
      const fragments = document.createDocumentFragment();
      const entries = document.createDocumentFragment();
      let offset = 0;
      matches.forEach(([start, length]) => {
        const end = start + length;
        const value = text.slice(start, end);
        fragments.append(document.createTextNode(text.slice(offset, start)));
        const mark = node("mark", value || "\u200b");
        if (!value) mark.title = "零长度匹配";
        fragments.append(mark);
        const shown = value.length > 150 ? value.slice(0, 150) + "…" : value;
        entries.append(node("li", `[${start}, ${end})  ${value ? JSON.stringify(shown) : "零长度匹配"}`));
        offset = end;
      });
      fragments.append(document.createTextNode(text.slice(offset)));
      preview.replaceChildren(fragments);
      list.replaceChildren(entries);
      status.textContent = truncated ? "显示前 300 项匹配（偏移按 UTF-16 计）" :
        `${matches.length} 项匹配${matches.length ? "（偏移按 UTF-16 计）" : ""}`;
    }

    function run() {
      if (!panel.isConnected || !pattern.value) return;
      const flags = checks.filter((input) => input.checked).map((input) => input.value).join("");
      const text = source.value;
      let url;
      try {
        url = URL.createObjectURL(new Blob([`(${regexWorker.toString()})();`], { type: "text/javascript" }));
        const active = new Worker(url);
        worker = active;
        active.onmessage = ({ data }) => {
          if (active !== worker) return;
          stop();
          if (data.error) {
            pattern.setAttribute("aria-invalid", "true");
            reportError(`正则语法错误：${data.error}`);
          } else {
            highlight(text, data.matches, data.truncated);
          }
        };
        active.onerror = () => {
          if (active !== worker) return;
          stop();
          reportError("当前浏览器环境无法运行正则测试");
        };
        timeout = setTimeout(() => {
          stop();
          reportError("正则匹配超时，请简化表达式或缩短测试文本");
        }, 1200);
        active.postMessage({ pattern: pattern.value, flags, source: text });
      } catch {
        stop();
        reportError("当前浏览器环境无法运行正则测试");
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    }

    function schedule(delay = 140) {
      clearTimeout(debounce);
      stop();
      pattern.removeAttribute("aria-invalid");
      preview.textContent = source.value;
      list.replaceChildren();
      status.textContent = pattern.value ? "正在匹配…" : "输入表达式后开始匹配";
      debounce = setTimeout(run, delay);
    }

    function clearPresetState() {
      panel.querySelectorAll('[data-dt^="preset-"]').forEach((chip) => chip.classList.remove("is-active"));
    }

    function onManualInput() {
      clearPresetState();
      schedule();
    }

    [pattern, source, ...checks].forEach((input) => input.addEventListener("input", onManualInput));
    regexPresets.forEach(([label, expression, sample, flags], index) => {
      const control = by(panel, `preset-${index}`);
      if (label === "学号") control.title = "通用示例：8–12 位数字，可按学校规则调整";
      control.addEventListener("click", () => {
        pattern.value = expression;
        source.value = sample;
        checks.forEach((input) => {
          input.checked = flags.includes(input.value);
        });
        clearPresetState();
        control.classList.add("is-active");
        pattern.focus();
        schedule(0);
        toast(`已填入${label}正则与测试样例，匹配结果已高亮`);
      });
    });
    schedule();
  }

  function hexToRgb(value) {
    const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim());
    if (!match) return null;
    const hex = match[1].length === 3 ? [...match[1]].map((digit) => digit.repeat(2)).join("") : match[1];
    return hex.match(/../g).map((pair) => parseInt(pair, 16));
  }

  function colorParts(value, name) {
    const text = value.trim();
    const wrapper = new RegExp(`^${name}\\(\\s*(.*?)\\s*\\)$`, "i").exec(text);
    const content = wrapper ? wrapper[1] : text;
    const parts = content.includes(",") ? content.split(/\s*,\s*/) : content.split(/\s+/);
    return parts.length === 3 ? parts : null;
  }

  function rgbInput(value) {
    const parts = colorParts(value, "rgb");
    if (!parts || !parts.every((part) => /^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(part))) return null;
    const channels = parts.map((part) => part.endsWith("%") ? Number(part.slice(0, -1)) * 255 / 100 : Number(part));
    return channels.some((channel) => channel > 255) ? null : channels.map(Math.round);
  }

  function hslInput(value) {
    const parts = colorParts(value, "hsl");
    const hue = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:deg)?$/i;
    const percentage = /^(?:\d+(?:\.\d+)?|\.\d+)%$/;
    if (!parts || !hue.test(parts[0]) || !parts.slice(1).every((part) => percentage.test(part))) return null;
    const [degrees, saturation, lightness] = parts.map((part) => parseFloat(part));
    if (!Number.isFinite(degrees) || saturation > 100 || lightness > 100) return null;
    const h = ((degrees % 360) + 360) % 360;
    const l = lightness / 100;
    const amplitude = saturation / 100 * Math.min(l, 1 - l);
    return [0, 8, 4].map((offset) => {
      const k = (offset + h / 30) % 12;
      return Math.round(255 * (l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    });
  }

  function rgbToHsl(rgb) {
    const [r, g, b] = rgb.map((channel) => channel / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) / 2;
    if (!delta) return [0, 0, l * 100];
    let h;
    if (max === r) h = (g - b) / delta;
    else if (max === g) h = 2 + (b - r) / delta;
    else h = 4 + (r - g) / delta;
    return [(h * 60 + 360) % 360, delta / (1 - Math.abs(2 * l - 1)) * 100, l * 100];
  }

  function luminance(rgb) {
    const weights = [0.2126, 0.7152, 0.0722];
    return rgb.reduce((sum, channel, index) => {
      const srgb = channel / 255;
      const linear = srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
      return sum + weights[index] * linear;
    }, 0);
  }

  function setupColor(panel) {
    panel.innerHTML = `
      <div class="dt-grid">
        <div class="dt-stack">
          ${field("调色盘", '<input type="color" data-dt="picker">')}
          ${field("HEX", '<input class="dt-mono" data-dt="hex" spellcheck="false" placeholder="#336699">')}
          ${field("RGB", '<input class="dt-mono" data-dt="rgb" spellcheck="false" placeholder="rgb(51, 102, 153)">')}
          ${field("HSL", '<input class="dt-mono" data-dt="hsl" spellcheck="false" placeholder="hsl(210, 50%, 40%)">')}
          <div class="dt-row">${button("copy-hex", "复制 HEX")}${button("copy-rgb", "复制 RGB")}${button("copy-hsl", "复制 HSL")}</div>
        </div>
        <div class="dt-stack">
          <div class="dt-swatch" data-dt="swatch">
            <span data-dt="black" style="color: #000">黑色文字</span>
            <span data-dt="white" style="color: #fff">白色文字</span>
          </div>
          <div class="dt-block">
            <div class="dt-label">WCAG AA 文字对比度参考</div>
            <div data-dt="ratio-black"></div><div data-dt="ratio-white"></div>
            <p class="dt-status">普通文字至少 4.5:1，大号文字至少 3:1。</p>
          </div>
        </div>
      </div>
      <p class="dt-status" data-dt="status" role="status"></p>`;
    const formats = { hex: hexToRgb, rgb: rgbInput, hsl: hslInput, picker: hexToRgb };
    const controls = Object.fromEntries(Object.keys(formats).map((key) => [key, by(panel, key)]));
    const status = by(panel, "status");
    const swatch = by(panel, "swatch");
    const ratioBlack = by(panel, "ratio-black");
    const ratioWhite = by(panel, "ratio-white");

    function render(rgb, active) {
      const hex = "#" + rgb.map((value) => value.toString(16).padStart(2, "0")).join("");
      const [h, s, l] = rgbToHsl(rgb).map((value) => Number(value.toFixed(2)));
      const values = { hex, picker: hex, rgb: `rgb(${rgb.join(", ")})`, hsl: `hsl(${h}, ${s}%, ${l}%)` };
      Object.entries(controls).forEach(([key, control]) => {
        if (key !== active) control.value = values[key];
        control.removeAttribute("aria-invalid");
      });
      const info = (ratio) => `${ratio.toFixed(2)}:1 · ${ratio >= 4.5 ? "普通文字达标" : ratio >= 3 ? "大号文字达标" : "低于 AA 阈值"}`;
      const light = luminance(rgb);
      swatch.style.backgroundColor = hex;
      ratioBlack.textContent = `黑色文字  ${info((light + 0.05) / 0.05)}`;
      ratioWhite.textContent = `白色文字  ${info(1.05 / (light + 0.05))}`;
      status.textContent = "";
    }

    Object.entries(controls).forEach(([key, control]) => {
      control.addEventListener("input", () => {
        const rgb = formats[key](control.value);
        if (rgb) {
          render(rgb, key);
        } else {
          control.setAttribute("aria-invalid", "true");
          status.textContent = `请输入有效的 ${key.toUpperCase()} 颜色值`;
        }
      });
      control.addEventListener("change", () => {
        if (control.hasAttribute("aria-invalid")) toast(status.textContent);
        else toast("颜色已更新");
      });
    });
    ["hex", "rgb", "hsl"].forEach((key) => onClick(panel, `copy-${key}`, (event) => {
      if (controls[key].hasAttribute("aria-invalid")) return toast(`请输入有效的 ${key.toUpperCase()} 颜色值`);
      copy(controls[key].value, key.toUpperCase(), event.currentTarget);
    }));
    render([51, 102, 153]);
  }

  function encodeBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (let index = 0; index < bytes.length; index += 8192) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    }
    return btoa(binary);
  }

  function decodeBase64(text) {
    const binary = atob(text);
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  }

  function setupCodec(panel) {
    panel.innerHTML = `
      <div class="dt-grid">
        ${field("输入文本", '<textarea class="dt-mono" data-dt="input" spellcheck="false"></textarea>')}
        ${field("输出结果", '<textarea class="dt-mono" data-dt="output" readonly></textarea>')}
      </div>
      <div class="dt-row dt-actions">
        ${button("b64-encode", "Base64 编码", true)}${button("b64-decode", "Base64 解码")}
        ${button("url-encode", "URL 编码", true)}${button("url-decode", "URL 解码")}
        ${button("reuse", "用结果作输入")}${button("copy", "复制输出")}
      </div>
      <p class="dt-status">URL 模式处理路径片段或单个参数值。空格编码为 %20，+ 保留其字面含义（编码为 %2B）。</p>
      <p class="dt-status" data-dt="status" role="status"></p>`;
    const input = by(panel, "input");
    const output = by(panel, "output");
    const status = by(panel, "status");
    const actions = [
      ["b64-encode", "Base64 编码", encodeBase64, "请检查输入是否为有效文本"],
      ["b64-decode", "Base64 解码", decodeBase64, "请输入有效的 Base64，解码内容须为 UTF-8 文本"],
      ["url-encode", "URL 编码", encodeURIComponent, "请检查输入是否为有效的 Unicode 文本"],
      ["url-decode", "URL 解码", decodeURIComponent, "请检查百分号转义及 UTF-8 字节是否完整"],
    ];
    let hasResult = false;
    function reset() {
      input.removeAttribute("aria-invalid");
      output.value = status.textContent = "";
      hasResult = false;
    }
    input.addEventListener("input", reset);
    actions.forEach(([key, label, transform, hint]) => onClick(panel, key, () => {
      reset();
      try {
        output.value = transform(input.value);
        hasResult = true;
        status.textContent = `${label}完成`;
      } catch {
        status.textContent = `${label}失败：${hint}`;
        input.setAttribute("aria-invalid", "true");
      }
      toast(status.textContent);
    }));
    onClick(panel, "reuse", () => {
      if (!hasResult) return toast("暂无可转入的结果");
      input.value = output.value;
      reset();
      input.focus();
      toast("已将结果填入输入框");
    });
    onClick(panel, "copy", (event) => copy(output.value, "编码结果", event.currentTarget));
  }

  // Keep postal codes paired with their city or district. Street lines are fabricated.
  // Address generator references: ALioooon/RealAddressGenerator and
  // moonrailgun/chinese-address-generator. The fixtures below are defined locally.
  const mockRegions = {
    CN: {
      label: "中国大陆",
      locations: [["北京市", "北京市朝阳区", "100020"], ["上海市", "上海市浦东新区", "200120"],
        ["广东省", "广州市", "510000"], ["浙江省", "杭州市", "310000"]],
      names: [["林", "周", "陈", "沈", "许"], ["清禾", "星遥", "子晨", "予安", "晓宁"]],
      nameJoin: "",
      streets: ["测试路", "样例街", "演示大道"],
      street: (name, number) => `${name}${number}号`,
      phone: () => `1990000${digits(4)}`,
    },
    US: {
      label: "美国",
      locations: [["NY", "New York", "10001", "212"], ["CA", "San Francisco", "94103", "415"],
        ["IL", "Chicago", "60601", "312"], ["WA", "Seattle", "98101", "206"]],
      names: [["Alex", "Jordan", "Morgan", "Avery"], ["Hayes", "Miller", "Carter", "Brooks"]],
      nameJoin: " ",
      streets: ["Sample Street", "Test Lane", "Demo Avenue"],
      street: (name, number) => `${number} ${name}`,
      phone: (area) => `+1 ${area}-555-01${digits(2)}`,
    },
    GB: {
      label: "英国",
      locations: [["England", "London", "SW1A 1AA"], ["Scotland", "Edinburgh", "EH1 1YZ"],
        ["Wales", "Cardiff", "CF10 3NQ"], ["Northern Ireland", "Belfast", "BT1 5GS"]],
      names: [["Ellis", "Riley", "Harriet", "Jamie"], ["Carter", "Taylor", "Davies", "Clarke"]],
      nameJoin: " ",
      streets: ["Sample Road", "Test Close", "Demo Lane"],
      street: (name, number) => `${number} ${name}`,
      phone: () => `+44 7700 900${digits(3)}`,
    },
    JP: {
      label: "日本",
      locations: [["東京都", "新宿区", "160-0022"], ["東京都", "千代田区", "100-0005"],
        ["大阪府", "大阪市北区", "530-0001"], ["京都府", "京都市下京区", "600-8216"]],
      names: [["佐藤", "高橋", "中村", "小林"], ["陽菜", "大輝", "遥", "葵"]],
      nameJoin: " ",
      streets: ["テスト町", "サンプル町", "デモ町"],
      street: (name, number) => `${name}${randomInt(1, 7)}丁目${number % 30 + 1}番${randomInt(1, 20)}号`,
      phone: () => `090-0000-${digits(4)}`,
    },
    CA: {
      label: "加拿大",
      locations: [["ON", "Toronto", "M5V 3L9", "416"], ["BC", "Vancouver", "V6B 4Y8", "604"],
        ["AB", "Calgary", "T2P 2M5", "403"], ["QC", "Montréal", "H2Y 1C6", "514"]],
      names: [["Casey", "Émile", "Camille", "Robin"], ["Martin", "Roy", "Campbell", "Lee"]],
      nameJoin: " ",
      streets: ["Sample Street", "Demo Avenue", "Test Crescent"],
      street: (name, number) => `${number} ${name}`,
      phone: (area) => `+1 ${area}-555-01${digits(2)}`,
    },
    DE: {
      label: "德国",
      locations: [["Berlin", "Berlin", "10115"], ["Bayern", "München", "80331"],
        ["Hamburg", "Hamburg", "20095"], ["Hessen", "Frankfurt am Main", "60311"]],
      names: [["Mia", "Luca", "Lena", "Noah"], ["Schmidt", "Weber", "Klein", "Fischer"]],
      nameJoin: " ",
      streets: ["Beispielstraße", "Testweg", "Musterallee"],
      street: (name, number) => `${name} ${number}`,
      phone: () => `+49 171 39200${digits(2)}`,
    },
  };

  const mockFields = [
    ["country", "国家或地区代码"], ["region", "省 / 州 / 地区"], ["city", "城市 / 区"],
    ["street", "街道及门牌"], ["postalCode", "邮编"], ["name", "模拟姓名"],
    ["email", "邮箱"], ["phone", "模拟手机号"], ["uuid", "UUID"],
  ];

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function digits(length) {
    return String(randomInt(0, 10 ** length - 1)).padStart(length, "0");
  }

  function pick(items) {
    return items[randomInt(0, items.length - 1)];
  }

  function uuidV4() {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    // getRandomValues is also available on ordinary HTTP origins.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  function mockRecord(country) {
    const config = mockRegions[country];
    const [region, city, postalCode, area] = pick(config.locations);
    const uuid = uuidV4();
    return {
      country, region, city,
      street: config.street(pick(config.streets), randomInt(1, 180)),
      postalCode,
      name: config.names.map(pick).join(config.nameJoin),
      email: `test.${uuid.slice(0, 12)}@example.com`,
      phone: config.phone(area),
      uuid,
    };
  }

  function mockCsv(records) {
    const columns = mockFields.map(([key]) => key);
    const rows = records.map((record) => columns.map((key) => {
      return '"' + record[key].replaceAll('"', '""') + '"';
    }).join(","));
    return "\uFEFF" + [columns.join(","), ...rows].join("\r\n") + "\r\n";
  }

  function download(content, type, filename) {
    const href = URL.createObjectURL(new Blob([content], { type }));
    const link = node("a");
    link.href = href;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    }
  }

  function setupMock(panel) {
    panel.innerHTML = `
      <div class="dt-row dt-actions">
        <label class="dt-row"><span class="dt-label">地区</span>
          <select class="dt-region" data-dt="region">
            ${Object.entries(mockRegions).map(([key, config]) => `<option value="${key}">${config.label}</option>`).join("")}
          </select>
        </label>
        ${button("one", "生成 1 条", true)}${button("five", "批量生成 5 条")}
        ${button("json", "导出 JSON")}${button("csv", "导出 CSV")}
      </div>
      <p class="dt-status">点击字段值可复制。请勿用这些样例寄送、拨号或发送短信。</p>
      <p class="dt-status" data-dt="status" role="status"></p>
      <div class="dt-stack" data-dt="records"></div>`;
    const region = by(panel, "region");
    const output = by(panel, "records");
    const status = by(panel, "status");
    let records = [];
    function generate(count, notify = true) {
      const fragments = document.createDocumentFragment();
      records = Array.from({ length: count }, () => mockRecord(region.value));
      records.forEach((record, index) => {
        const group = node("fieldset", undefined, "dt-block dt-record");
        group.append(node("legend", `样例 ${index + 1}`));
        const grid = node("div", undefined, "dt-grid");
        mockFields.forEach(([key, label]) => {
          const cell = node("div", undefined, "dt-field");
          const value = node("button", record[key], "dt-value dt-mono");
          value.type = "button";
          value.title = `复制${label}`;
          value.setAttribute("aria-label", `复制${label}：${record[key]}`);
          value.addEventListener("click", () => copy(record[key], label, value));
          cell.append(node("span", label, "dt-label"), value);
          grid.append(cell);
        });
        group.append(grid);
        fragments.append(group);
      });
      output.replaceChildren(fragments);
      status.textContent = `已生成 ${records.length} 条${mockRegions[region.value].label}样例`;
      if (notify) toast(status.textContent);
    }
    onClick(panel, "one", () => generate(1));
    onClick(panel, "five", () => generate(5));
    region.addEventListener("change", () => generate(records.length || 1));
    ["json", "csv"].forEach((ext) => onClick(panel, ext, () => {
      try {
        const content = ext === "json" ? JSON.stringify(records, null, 2) : mockCsv(records);
        const type = ext === "json" ? "application/json" : "text/csv";
        download(content, type + ";charset=utf-8", `mock-address-${region.value.toLowerCase()}.${ext}`);
        toast(`已发起 ${ext.toUpperCase()} 下载${records.length} 条`);
      } catch {
        toast("导出失败，请重试");
      }
    }));
    generate(1, false);
  }

  CapybaraRegistry.registerPage('devtools', initDevToolbox);
})();

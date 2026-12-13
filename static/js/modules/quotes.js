/* 每日一句治愈语录模块（纯前端：内置 4 类语录 + 日期稳定哈希轮换 + 随机换一句 + localStorage 收藏） */
"use strict";

const DAILY_QUOTE_FAV_KEY = "capybara_fav_quotes";

/**
 * 每日一句内置语录库（4 类 × 7 条 = 28 条，温暖治愈 + 水豚梗 + 校园感）
 */
const DAILY_QUOTES = [
  // 学习激励（7 条）
  {
    text: "代码报错别慌张，连水豚泡温泉都要慢慢试水温，每次 debug 都在离满分更近一点点 🍊",
    category: "学习激励",
  },
  {
    text: "不必一口气跑完整个学期，今天把眼前这一页笔记啃下来，就已经打败昨天想放弃的自己啦 ✨",
    category: "学习激励",
  },
  {
    text: "图书馆傍晚的灯光很暖，你低头演算的样子，其实悄悄照亮了未来的很多条路 📚",
    category: "学习激励",
  },
  {
    text: "早八的困意总会散去，但你认真记下的每一个知识点，会在期末悄悄给你递上小橘子 🌅",
    category: "学习激励",
  },
  {
    text: "哪怕今天只推进了 1% 的进度，也是稳稳向前的 1%——水豚走得慢，但从不走回头路 🐾",
    category: "学习激励",
  },
  {
    text: "难懂的算法题就像打结的耳机线，深呼吸松一松手，耐着性子总能理出顺畅的思路 💻",
    category: "学习激励",
  },
  {
    text: "别和别人的进度条内耗，按自己的节奏扎根，花期不同，盛开一样耀眼 🌱",
    category: "学习激励",
  },

  // 治愈暖心（7 条）
  {
    text: "如果今天有点累，就允许自己先按下暂停键，泡杯热茶，你已经很努力地撑过很多事啦 ♨️",
    category: "治愈暖心",
  },
  {
    text: "坏情绪就像突如其来的阵雨，找个暖暖的屋檐躲一会儿，云散之后风还是甜的 🌤️",
    category: "治愈暖心",
  },
  {
    text: "世界偶尔吵闹，但在水豚小窝里，你永远不需要假装坚强，慢慢来也完全没关系 💛",
    category: "治愈暖心",
  },
  {
    text: "记得按时吃饭、多喝温水，照顾好自己本身就是今天最重要的一件正事 🍚",
    category: "治愈暖心",
  },
  {
    text: "就算今天什么大事都没做成，平安、健康、好好呼吸了一整天，也值得给自己竖个大拇指 🫶",
    category: "治愈暖心",
  },
  {
    text: "晚风吹过的时候别回头叹气，那些你熬过的微凉夜晚，都在悄悄替你攒着好运 ✨",
    category: "治愈暖心",
  },
  {
    text: "给自己留一点发呆的空白吧，连月亮都有圆缺，人当然也可以偶尔电量不足 🌙",
    category: "治愈暖心",
  },

  // 水豚哲学（7 条）
  {
    text: "水豚的头顶能稳稳托住小橘子，不是因为风平浪静，而是因为情绪稳定、遇事不慌 🦫🍊",
    category: "水豚哲学",
  },
  {
    text: "天塌下来先泡五分钟温泉，很多看似火烧眉毛的事，泡完发现其实也就温水煮茶 ♨️",
    category: "水豚哲学",
  },
  {
    text: "与其精神内耗到半夜三点，不如学水豚原地放空：问题不会自己消失，但睡饱了才有力气解决 💤",
    category: "水豚哲学",
  },
  {
    text: "水豚社交守则第一条：合得来就一起晒太阳，合不来就礼貌点点头，各自安好不费电 ☀️",
    category: "水豚哲学",
  },
  {
    text: "真正的松弛感不是摆烂，而是心里有底气、手上有节奏，哪怕 deadline 在前也稳如泰山 🌿",
    category: "水豚哲学",
  },
  {
    text: "如果生活递给你一颗酸橘子，水豚选择先顶在头上当装饰，等心情好了再慢慢剥开 🍊",
    category: "水豚哲学",
  },
  {
    text: "允许偶尔慢半拍，水豚之所以人见人爱，就是因为它从不急着向谁证明自己 🫧",
    category: "水豚哲学",
  },

  // 校园生活（7 条）
  {
    text: "操场傍晚的晚霞和食堂刚出锅的热汤，是大学校园免费派发的双倍治愈套餐 🌇",
    category: "校园生活",
  },
  {
    text: "刚逃过早八点名、又刚好赶上最后一班校车——今天也是被校园幸运之神眷顾的一天 🚌",
    category: "校园生活",
  },
  {
    text: "宿舍里那句随口的「带饭吗」，和下课后一起走过的林荫道，以后回头看全都是闪光的青春 🌳",
    category: "校园生活",
  },
  {
    text: "从教学楼抱书回宿舍的路上，如果抬头刚好撞见一颗很亮的星星，就把今天的小烦恼交给夜风吧 🌟",
    category: "校园生活",
  },
  {
    text: "ddl 是第一生产力，但提前写完作业后躺在床上刷手机的快乐，才是校园顶级奢侈品 📝",
    category: "校园生活",
  },
  {
    text: "偶尔被满课表安排得晕头转向，别忘了课间十分钟也能晒晒太阳、伸个懒腰充个电 🎒",
    category: "校园生活",
  },
  {
    text: "教室后排的微风、笔记本边角的涂鸦、还有并肩赶路的朋友，都在把平凡的学期酿成甜橘子汽水 🫧",
    category: "校园生活",
  },
];

const QUOTE_CATEGORY_META = {
  学习激励: { icon: "📚", cls: "cat-study" },
  治愈暖心: { icon: "💛", cls: "cat-heal" },
  水豚哲学: { icon: "🦫", cls: "cat-capy" },
  校园生活: { icon: "🎒", cls: "cat-campus" },
};

const quoteRuntime = {
  todayDate: "",
  todayIndex: 0,
  currentIndex: 0,
  favorites: [],
  favPanelOpen: false,
};

// ==================== 日期稳定哈希算法 ====================

function getQuoteTodayStr() {
  if (typeof todayIso === "function") return todayIso();
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * 对 YYYY-MM-DD 字符串做 FNV-1a 32 位哈希并取模，保证同一天内结果恒定不跳变
 */
function hashQuoteDate(dateStr) {
  const str = String(dateStr || "");
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function getDailyQuoteIndex(dateStr = getQuoteTodayStr()) {
  if (!DAILY_QUOTES.length) return 0;
  return hashQuoteDate(dateStr) % DAILY_QUOTES.length;
}

// ==================== localStorage 收藏持久化 ====================

function readFavQuotes() {
  try {
    const raw = localStorage.getItem(DAILY_QUOTE_FAV_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const cleaned = [];
    for (const item of parsed) {
      if (!item || typeof item.text !== "string" || !item.text.trim()) continue;
      if (seen.has(item.text)) continue;
      seen.add(item.text);
      cleaned.push({
        text: item.text,
        category: typeof item.category === "string" && item.category ? item.category : "水豚哲学",
        savedAt: typeof item.savedAt === "string" ? item.savedAt : "",
      });
    }
    return cleaned;
  } catch {
    return [];
  }
}

function writeFavQuotes(list) {
  try {
    localStorage.setItem(DAILY_QUOTE_FAV_KEY, JSON.stringify(list));
  } catch {
    // 隐私模式或存储受限时静默忽略
  }
}

function isQuoteFavorited(text) {
  return quoteRuntime.favorites.some((item) => item.text === text);
}

// ==================== DOM 渲染与交互 ====================

function getQuoteEl(id) {
  if (typeof $ === "function") return $(id);
  return typeof document !== "undefined" ? document.getElementById(id) : null;
}

function escapeQuoteHtml(str) {
  if (typeof escapeHtml === "function") return escapeHtml(str);
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderFavQuoteList() {
  const panel = getQuoteEl("dailyQuoteFavPanel");
  const listEl = getQuoteEl("dailyQuoteFavList");
  const countBtn = getQuoteEl("dailyQuoteFavCount");

  if (countBtn) {
    const total = quoteRuntime.favorites.length;
    countBtn.textContent = `❤️ 已收藏 ${total} 句`;
    countBtn.classList.toggle("has-favs", total > 0);
    countBtn.setAttribute("aria-expanded", String(quoteRuntime.favPanelOpen));
  }

  if (!panel || !listEl) return;
  panel.hidden = !quoteRuntime.favPanelOpen;
  if (!quoteRuntime.favPanelOpen) return;

  if (!quoteRuntime.favorites.length) {
    listEl.innerHTML = `<div class="daily-quote-fav-empty">还没有收藏语录哦～看到戳心的句子就点右上角「🤍 收藏」存进小窝吧 🍊</div>`;
    return;
  }

  listEl.innerHTML = quoteRuntime.favorites
    .map((item, idx) => {
      const meta = QUOTE_CATEGORY_META[item.category] || { icon: "✨", cls: "cat-capy" };
      return `
        <div class="daily-quote-fav-item" data-fav-idx="${idx}">
          <button class="daily-quote-fav-pick" type="button" data-fav-pick="${idx}" title="在卡片上展示这句话">
            <span class="daily-quote-cat daily-quote-cat-sm ${meta.cls}">${meta.icon} ${escapeQuoteHtml(item.category)}</span>
            <span class="daily-quote-fav-text">${escapeQuoteHtml(item.text)}</span>
          </button>
          <button class="daily-quote-fav-remove" type="button" data-fav-remove="${idx}" aria-label="取消收藏" title="取消收藏">✕</button>
        </div>`;
    })
    .join("");
}

function getDailyQuoteText() {
  if (!quoteRuntime.todayDate) {
    quoteRuntime.todayDate = getQuoteTodayStr();
    quoteRuntime.todayIndex = getDailyQuoteIndex(quoteRuntime.todayDate);
    quoteRuntime.currentIndex = quoteRuntime.todayIndex;
  }
  const q = DAILY_QUOTES[quoteRuntime.currentIndex];
  return q ? q.text : "";
}

function renderDailyQuote(options = {}) {
  const { animate = false } = options;
  const quote = DAILY_QUOTES[quoteRuntime.currentIndex] || DAILY_QUOTES[0];
  if (!quote) return;

  const textEl = getQuoteEl("dailyQuoteText");
  const heroQuoteEl = getQuoteEl("ovQuote");
  const catEl = getQuoteEl("dailyQuoteCat");
  const modeEl = getQuoteEl("dailyQuoteModeTag");
  const favBtn = getQuoteEl("dailyQuoteFav");

  if (textEl) {
    textEl.textContent = quote.text;
    if (animate) {
      textEl.classList.remove("is-swapping");
      void textEl.offsetWidth;
      textEl.classList.add("is-swapping");
    }
  }

  if (heroQuoteEl) {
    heroQuoteEl.textContent = quote.text;
  }

  if (catEl) {
    const meta = QUOTE_CATEGORY_META[quote.category] || { icon: "✨", cls: "cat-capy" };
    catEl.textContent = `${meta.icon} ${quote.category}`;
    catEl.className = `daily-quote-cat ${meta.cls}`;
  }

  if (modeEl) {
    const isDefaultToday = quoteRuntime.currentIndex === quoteRuntime.todayIndex;
    modeEl.textContent = isDefaultToday ? `今日默认 · ${quoteRuntime.todayDate}` : "随机漫游中";
    modeEl.classList.toggle("is-random", !isDefaultToday);
  }

  if (favBtn) {
    const favorited = isQuoteFavorited(quote.text);
    favBtn.classList.toggle("is-favorited", favorited);
    favBtn.setAttribute("aria-pressed", String(favorited));
    favBtn.title = favorited ? "点击取消收藏" : "收藏这条治愈语录";
    const heartEl = favBtn.querySelector(".fav-heart");
    const labelEl = favBtn.querySelector(".fav-label");
    if (heartEl) heartEl.textContent = favorited ? "❤️" : "🤍";
    if (labelEl) labelEl.textContent = favorited ? "已收藏" : "收藏";
  }

  renderFavQuoteList();
}

/**
 * 随机换一句（尽量不同于当前句；不持久化，刷新页面后仍回到当日默认句）
 */
function refreshQuote() {
  const total = DAILY_QUOTES.length;
  if (total <= 1) {
    renderDailyQuote({ animate: true });
    return DAILY_QUOTES[0] || null;
  }

  let nextIdx = quoteRuntime.currentIndex;
  for (let tries = 0; tries < 8 && nextIdx === quoteRuntime.currentIndex; tries += 1) {
    nextIdx = Math.floor(Math.random() * total);
  }
  if (nextIdx === quoteRuntime.currentIndex) {
    nextIdx = (quoteRuntime.currentIndex + 1) % total;
  }

  quoteRuntime.currentIndex = nextIdx;
  renderDailyQuote({ animate: true });

  const refreshBtn = getQuoteEl("dailyQuoteRefresh");
  if (refreshBtn) {
    refreshBtn.classList.remove("is-spinning");
    void refreshBtn.offsetWidth;
    refreshBtn.classList.add("is-spinning");
  }

  return DAILY_QUOTES[nextIdx];
}

/**
 * 收藏 / 取消收藏当前展示的语录，并持久化至 localStorage
 */
function toggleFavoriteQuote() {
  const quote = DAILY_QUOTES[quoteRuntime.currentIndex];
  if (!quote) return false;

  const existingIdx = quoteRuntime.favorites.findIndex((item) => item.text === quote.text);
  let nowFav = false;
  if (existingIdx >= 0) {
    quoteRuntime.favorites.splice(existingIdx, 1);
    nowFav = false;
    if (typeof showToast === "function") {
      showToast("已移出语录收藏夹 🫧");
    }
  } else {
    quoteRuntime.favorites.unshift({
      text: quote.text,
      category: quote.category,
      savedAt: getQuoteTodayStr(),
    });
    nowFav = true;
    if (typeof showToast === "function") {
      showToast("已把这句温暖收进小窝收藏夹啦 ❤️");
    }
  }

  writeFavQuotes(quoteRuntime.favorites);
  renderDailyQuote({ animate: false });
  return nowFav;
}

function toggleFavQuotePanel() {
  quoteRuntime.favPanelOpen = !quoteRuntime.favPanelOpen;
  renderFavQuoteList();
}

function initDailyQuotes() {
  const card = getQuoteEl("dailyQuoteCard");
  if (!card) return;

  quoteRuntime.todayDate = getQuoteTodayStr();
  quoteRuntime.todayIndex = getDailyQuoteIndex(quoteRuntime.todayDate);
  quoteRuntime.currentIndex = quoteRuntime.todayIndex;
  quoteRuntime.favorites = readFavQuotes();
  quoteRuntime.favPanelOpen = false;

  renderDailyQuote({ animate: false });

  const refreshBtn = getQuoteEl("dailyQuoteRefresh");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => refreshQuote());
  }

  const favBtn = getQuoteEl("dailyQuoteFav");
  if (favBtn) {
    favBtn.addEventListener("click", () => toggleFavoriteQuote());
  }

  const favCountBtn = getQuoteEl("dailyQuoteFavCount");
  if (favCountBtn) {
    favCountBtn.addEventListener("click", () => toggleFavQuotePanel());
  }

  const favListEl = getQuoteEl("dailyQuoteFavList");
  if (favListEl) {
    favListEl.addEventListener("click", (e) => {
      const removeBtn = e.target.closest("[data-fav-remove]");
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.favRemove);
        if (Number.isInteger(idx) && idx >= 0 && idx < quoteRuntime.favorites.length) {
          quoteRuntime.favorites.splice(idx, 1);
          writeFavQuotes(quoteRuntime.favorites);
          renderDailyQuote({ animate: false });
          if (typeof showToast === "function") {
            showToast("已取消收藏该语录 🫧");
          }
        }
        return;
      }

      const pickBtn = e.target.closest("[data-fav-pick]");
      if (pickBtn) {
        const idx = Number(pickBtn.dataset.favPick);
        const target = quoteRuntime.favorites[idx];
        if (!target) return;
        const foundIdx = DAILY_QUOTES.findIndex((q) => q.text === target.text);
        if (foundIdx >= 0) {
          quoteRuntime.currentIndex = foundIdx;
          renderDailyQuote({ animate: true });
        }
      }
    });
  }
}

if (typeof window !== "undefined") {
  window.DAILY_QUOTES = DAILY_QUOTES;
  window.refreshQuote = refreshQuote;
  window.toggleFavoriteQuote = toggleFavoriteQuote;
  window.getDailyQuoteIndex = getDailyQuoteIndex;
  window.getDailyQuoteText = getDailyQuoteText;
}

if (typeof CapybaraRegistry !== "undefined" && typeof CapybaraRegistry.registerInit === "function") {
  CapybaraRegistry.registerInit(initDailyQuotes);
}

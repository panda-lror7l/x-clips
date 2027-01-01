(() => {
  "use strict";

  const DATA_URL = "https://raw.githubusercontent.com/panda-lror7l/chzzk-vod-worker/x-clips-data/clips.json";
  const PAGE_SIZE = 60;
  const KST_TZ = "Asia/Seoul";
  const SYNC_KEY = "xclips-synced-at";
  const GROUP_MIN_CHARS = 6;
  const GROUP_CONTAIN_MIN = 8;
  const GROUP_CONTAIN_RATIO = 0.6;
  const GROUP_DICE_MIN = 0.9;
  const MEMO_LIMIT = 24;

  const MEMBER_META = {
    yuni: { color: "#b39dff", emoji: "☪️", short: "유니" },
    huya: { color: "#a184ff", emoji: "💜", short: "후야" },
    hina: { color: "#e8b48f", emoji: "🎀", short: "히나" },
    mashiro: { color: "#e07a7a", emoji: "🧇", short: "마시로" },
    lize: { color: "#e05a63", emoji: "🍷", short: "리제" },
    tabi: { color: "#7fd4ff", emoji: "🧭", short: "타비" },
    shibuki: { color: "#c7a9ea", emoji: "⛩️", short: "시부키" },
    rin: { color: "#5f9ef2", emoji: "☁️", short: "린" },
    nana: { color: "#ff8ca1", emoji: "🔫", short: "나나" },
    riko: { color: "#6fdc9f", emoji: "⚔️", short: "리코" },
    toa: { color: "#c77bd6", emoji: "🪦", short: "토아" },
    rang: { color: "#ffc14b", emoji: "🐯", short: "랑" },
    hiyori: { color: "#f4a5c2", emoji: "👻", short: "히요리" },
    mary: { color: "#efd379", emoji: "🪡", short: "메리" },
    gangji: { color: "#ff8a4c", emoji: "🥔", short: "강지" },
  };

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10z"/></svg>',
    rt: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    reply: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.8A8 8 0 1 1 21 12z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
    external: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>',
    layers: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/></svg>',
    chevron: '<svg class="chev" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  };

  const state = {
    doc: null,
    clips: [],
    members: [],
    memberMap: {},
    member: "all",
    sort: "latest",
    date: "all",
    query: "",
    dates: [],
    groups: [],
    groupLookup: new Map(),
    viewGroups: new Map(),
    expanded: new Set(),
    memo: new Map(),
    sceneCount: 0,
    limit: PAGE_SIZE,
    loading: false,
    offline: typeof navigator !== "undefined" && navigator.onLine === false,
    fromCache: false,
    lastSyncAt: 0,
  };

  const els = {
    updated: document.getElementById("updated"),
    refreshBtn: document.getElementById("refreshBtn"),
    totalBadge: document.getElementById("totalBadge"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    memberPills: document.getElementById("memberPills"),
    sortSegment: document.getElementById("sortSegment"),
    resultCount: document.getElementById("resultCount"),
    datePills: document.getElementById("datePills"),
    dateBar: document.getElementById("dateBar"),
    activeFilters: document.getElementById("activeFilters"),
    feed: document.getElementById("feed"),
    skeleton: document.getElementById("skeleton"),
    toast: document.getElementById("toast"),
    topbar: document.querySelector(".topbar"),
    controls: document.getElementById("controls"),
    offlineBadge: document.getElementById("offlineBadge"),
    offlineSynced: document.getElementById("offlineSynced"),
  };

  // ---------------------------------------------------------------- helpers

  const dateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: KST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

  function kstDate(date = new Date()) {
    return dateFmt.format(date);
  }

  function yesterdayKst() {
    return kstDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
  }

  function dayParts(dateStr) {
    const [y, m, d] = String(dateStr || "").split("-").map(Number);
    const idx = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
    return { y, m, d, weekday: WEEKDAYS[idx] || "" };
  }

  function dayLabel(dateStr) {
    const { y, m, d, weekday } = dayParts(dateStr);
    const today = kstDate();
    const yest = yesterdayKst();
    const rel = dateStr === today ? "오늘" : dateStr === yest ? "어제" : "";
    const year = dateStr.slice(0, 4) !== today.slice(0, 4) ? `${y}년 ` : "";
    return { rel, text: `${year}${m}월 ${d}일 (${weekday})` };
  }

  function dayShort(dateStr) {
    const { rel, text } = dayLabel(dateStr);
    if (rel) return rel;
    const { m, d, y, weekday } = dayParts(dateStr);
    const today = kstDate();
    const year = dateStr.slice(0, 4) !== today.slice(0, 4) ? `${String(y).slice(2)}.` : "";
    return `${year}${m}.${d} ${weekday}`;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => {
      switch (ch) {
        case "&": return "&amp;";
        case "<": return "&lt;";
        case ">": return "&gt;";
        case '"': return "&quot;";
        default: return "'";
      }
    });
  }

  function fmtCompact(n) {
    const v = Number(n) || 0;
    if (v >= 100000000) return (v / 100000000).toFixed(v >= 1000000000 ? 0 : 1).replace(/\.0$/, "") + "억";
    if (v >= 10000) return (v / 10000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, "") + "만";
    if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "") + "천";
    return String(v);
  }

  function fmtDur(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function thumbUrl(thumb) {
    if (!thumb) return "";
    const sep = thumb.includes("?") ? "&" : "?";
    return `${thumb}${sep}name=medium`;
  }

  function avatarUrl(avatar) {
    if (!avatar) return "";
    return avatar.replace(/_normal(\.[a-z]+)?(\?.*)?$/i, "_200x200$1");
  }

  function tweetUrl(clip) {
    return clip.url || `https://x.com/${clip.handle || "i"}/status/${clip.id}`;
  }

  function highlightText(text) {
    const safe = esc(text || "").replace(/\n/g, "<br>");
    return safe.replace(/(#(?!\d+;)[\p{L}\p{N}_]+)/gu, '<span class="hashtag">$1</span>');
  }

  // ---------------------------------------------------------------- scene grouping

  function sceneClean(text) {
    return String(text || "")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/#[^\s#]+/g, " ")
      .replace(/[ㅋㅎ]{2,}/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "");
  }

  function bigramSet(text) {
    const set = new Set();
    for (let i = 0; i < text.length - 1; i++) set.add(text.slice(i, i + 2));
    return set;
  }

  function digitSignature(text) {
    const runs = text.match(/\d+/g);
    return runs ? runs.join(",") : "";
  }

  function diceSets(a, b) {
    if (!a.size || !b.size) return 0;
    const small = a.size <= b.size ? a : b;
    const big = small === a ? b : a;
    let common = 0;
    for (const gram of small) if (big.has(gram)) common++;
    return (2 * common) / (a.size + b.size);
  }

  function sceneSimilarity(a, b) {
    const x = a._clean;
    const y = b._clean;
    if (x.length < GROUP_MIN_CHARS || y.length < GROUP_MIN_CHARS) return 0;
    if (x === y) return 1;
    const dice = diceSets(a._grams, b._grams);
    const short = x.length <= y.length ? x : y;
    const long = x.length <= y.length ? y : x;
    if (
      short.length >= GROUP_CONTAIN_MIN &&
      short.length / long.length >= GROUP_CONTAIN_RATIO &&
      long.includes(short)
    ) {
      return Math.max(dice, 0.93);
    }
    if (a._digits !== b._digits) return 0;
    return dice >= GROUP_DICE_MIN ? dice : 0;
  }

  function buildGroups(clips) {
    const buckets = new Map();
    for (const clip of clips) {
      const key = `${clip.member}\u0000${clip.date || ""}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = [];
        buckets.set(key, bucket);
      }
      bucket.push(clip);
    }
    const groups = [];
    for (const bucket of buckets.values()) {
      bucket.sort(
        (a, b) =>
          (Number(b.t) || 0) - (Number(a.t) || 0) ||
          String(b.id).localeCompare(String(a.id))
      );
      const index = new Map();
      for (const clip of bucket) {
        const candidates = new Set();
        if (clip._clean.length >= GROUP_MIN_CHARS) {
          for (const gram of clip._grams) {
            const hits = index.get(gram);
            if (hits) for (const group of hits) candidates.add(group);
          }
        }
        let best = null;
        let bestScore = 0;
        for (const group of candidates) {
          const score = sceneSimilarity(clip, group.anchor);
          if (score > bestScore) {
            bestScore = score;
            best = group;
          }
          if (bestScore >= 1) break;
        }
        if (best) {
          best.rows.push(clip);
          clip._groupKey = best.key;
        } else {
          const group = { key: `g:${clip.id}`, anchor: clip, rows: [clip] };
          clip._groupKey = group.key;
          groups.push(group);
          if (clip._clean.length >= GROUP_MIN_CHARS) {
            for (const gram of clip._grams) {
              let hits = index.get(gram);
              if (!hits) {
                hits = [];
                index.set(gram, hits);
              }
              hits.push(group);
            }
          }
        }
      }
    }
    return groups;
  }

  let toastTimer = 0;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800);
  }

  function readStoredSync() {
    try {
      const value = Number(localStorage.getItem(SYNC_KEY));
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  async function readCachedSync() {
    try {
      if (!("caches" in window)) return 0;
      const cache = await caches.open("x-clips-data");
      const hit = await cache.match(DATA_URL);
      const value = Number(hit && hit.headers.get("x-clips-synced-at")) || 0;
      return value > 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  function askServiceWorker() {
    return new Promise((resolve) => {
      const controller = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!controller) {
        resolve(null);
        return;
      }
      const channel = new MessageChannel();
      const timer = setTimeout(() => resolve(null), 400);
      channel.port1.onmessage = (event) => {
        clearTimeout(timer);
        const data = event.data;
        resolve(data && typeof data.fromCache === "boolean" ? data.fromCache : null);
      };
      controller.postMessage({ type: "data-source" }, [channel.port2]);
    });
  }

  function writeStoredSync(ms) {
    try {
      localStorage.setItem(SYNC_KEY, String(ms));
    } catch (_) {}
  }

  function syncTimeText(ms) {
    const d = new Date(ms);
    return `${dateFmt.format(d).slice(5).replace("-", ".")} ${timeFmt.format(d)}`;
  }

  function renderSyncBadge() {
    if (!els.offlineBadge) return;
    const offline = state.offline || navigator.onLine === false;
    els.offlineBadge.hidden = !offline;
    if (!offline || !els.offlineSynced) return;
    els.offlineSynced.textContent = state.lastSyncAt
      ? `마지막 동기화 ${syncTimeText(state.lastSyncAt)}`
      : "저장된 데이터 없음";
  }

  function syncStickyMetrics() {
    const root = document.documentElement;
    if (els.topbar) root.style.setProperty("--topbar-h", `${els.topbar.offsetHeight}px`);
    if (els.controls) root.style.setProperty("--controls-h", `${els.controls.offsetHeight}px`);
  }

  // ---------------------------------------------------------------- data

  function ingest(doc) {
    state.doc = doc || {};
    state.clips = Array.isArray(doc && doc.clips) ? doc.clips.filter((c) => c && c.id && c.member) : [];
    state.clips.sort((a, b) => (Number(b.t) || 0) - (Number(a.t) || 0) || Number(b.id) - Number(a.id));

    const fromDoc = Array.isArray(doc && doc.members) ? doc.members : [];
    const ids = [];
    const seen = new Set();
    for (const m of fromDoc) {
      if (m && m.id && !seen.has(m.id)) {
        seen.add(m.id);
        ids.push(m.id);
      }
    }
    const countMap = {};
    for (const clip of state.clips) countMap[clip.member] = (countMap[clip.member] || 0) + 1;
    state.members = ids.map((id) => {
      const raw = fromDoc.find((m) => m && m.id === id) || { id };
      const meta = MEMBER_META[id] || {};
      return {
        id,
        name: raw.name || id,
        short: meta.short || raw.name || id,
        handle: raw.handle || "",
        tag: raw.tag || "",
        color: meta.color || "#8b8b96",
        emoji: meta.emoji || "",
        count: countMap[id] || 0,
      };
    });
    state.memberMap = {};
    for (const m of state.members) state.memberMap[m.id] = m;

    for (const clip of state.clips) {
      const member = state.memberMap[clip.member];
      clip._clean = sceneClean(clip.text);
      clip._grams = bigramSet(clip._clean);
      clip._digits = digitSignature(clip._clean);
      clip._search = [
        clip.text,
        clip.name,
        clip.handle,
        clip.tag,
        clip.member,
        member && member.name,
        member && member.short,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
    }
    state.groups = buildGroups(state.clips);
    state.groupLookup = new Map(state.groups.map((group) => [group.key, group]));
    state.sceneCount = state.groups.length;
    state.memo.clear();
    for (const key of [...state.expanded]) {
      if (!state.groupLookup.has(key)) state.expanded.delete(key);
    }
    state.dates = collectDates();

    if (state.member !== "all" && !state.memberMap[state.member]) state.member = "all";
    if (state.date !== "all" && !state.dates.includes(state.date)) state.date = "all";

    const updatedAt = doc && (doc.updatedAtMs || (doc.updatedAt ? Date.parse(doc.updatedAt) : 0));
    if (updatedAt) {
      const d = new Date(updatedAt);
      els.updated.textContent = `업데이트 ${dateFmt.format(d).slice(5).replace("-", ".")} ${timeFmt.format(d)} KST`;
    } else {
      els.updated.textContent = "업데이트 정보 없음";
    }
    els.totalBadge.textContent = `${state.clips.length}개`;
    els.totalBadge.title = `클립 ${state.clips.length}개 · 장면 ${state.sceneCount}개`;
    els.updated.title = doc && doc.updatedAt ? doc.updatedAt : "";

    renderMemberPills();
    renderDatePills();
    render();
    syncStickyMetrics();
  }

  function collectDates() {
    const set = new Set();
    for (const clip of state.clips) if (clip.date) set.add(clip.date);
    return [...set].sort().reverse();
  }

  function countForMember(id) {
    if (id === "all") return state.clips.length;
    const m = state.memberMap[id];
    return m ? m.count : 0;
  }

  function renderMemberPills() {
    const items = [
      `<button type="button" class="pill" role="tab" data-member="all" aria-selected="${state.member === "all"}">전체<span class="cnt">${countForMember("all")}</span></button>`,
    ];
    for (const m of state.members) {
      items.push(
        `<button type="button" class="pill" role="tab" data-member="${esc(m.id)}" aria-selected="${state.member === m.id}" style="--mc:${m.color}">` +
          `<i class="dot"></i>${esc(m.short)}<span class="cnt">${m.count}</span>` +
        `</button>`
      );
    }
    els.memberPills.innerHTML = items.join("");
    const active = els.memberPills.querySelector('[aria-selected="true"]');
    if (active && typeof active.scrollIntoView === "function") {
      if (state.member !== "all") {
        active.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
      } else {
        els.memberPills.scrollLeft = 0;
      }
    }
  }

  function renderDatePills() {
    const dates = state.dates;
    if (!dates.length) {
      els.dateBar.hidden = true;
      els.datePills.innerHTML = "";
      return;
    }
    els.dateBar.hidden = false;
    const items = [
      `<button type="button" class="pill" role="tab" data-date="all" aria-selected="${state.date === "all"}">전체 날짜</button>`,
    ];
    for (const date of dates) {
      items.push(
        `<button type="button" class="pill" role="tab" data-date="${esc(date)}" aria-selected="${state.date === date}">${esc(dayShort(date))}</button>`
      );
    }
    els.datePills.innerHTML = items.join("");
  }

  // ---------------------------------------------------------------- filtering

  function compareClips(a, b) {
    if (state.sort === "popular") {
      const likes = (Number(b.likes) || 0) - (Number(a.likes) || 0);
      if (likes) return likes;
      const views = (Number(b.views) || 0) - (Number(a.views) || 0);
      if (views) return views;
    }
    const time = (Number(b.t) || 0) - (Number(a.t) || 0);
    if (time) return time;
    return String(b.id).localeCompare(String(a.id));
  }

  function filterKey() {
    return `${state.member}|${state.date}|${state.sort}|${state.query.trim().toLowerCase()}`;
  }

  function filteredGroups() {
    const key = filterKey();
    if (state.memo.has(key)) return state.memo.get(key);
    const words = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const groups = [];
    let clipCount = 0;
    for (const group of state.groups) {
      if (state.member !== "all" && group.anchor.member !== state.member) continue;
      if (state.date !== "all" && group.anchor.date !== state.date) continue;
      let rows = group.rows;
      if (words.length) {
        rows = rows.filter((clip) => words.every((word) => clip._search.includes(word)));
        if (!rows.length) continue;
      }
      if (rows === group.rows) rows = rows.slice();
      rows.sort(compareClips);
      groups.push({ key: group.key, head: rows[0], rows });
      clipCount += rows.length;
    }
    groups.sort((a, b) => compareClips(a.head, b.head));
    const result = { groups, clipCount, sceneCount: groups.length };
    if (state.memo.size >= MEMO_LIMIT) state.memo.delete(state.memo.keys().next().value);
    state.memo.set(key, result);
    return result;
  }

  // ---------------------------------------------------------------- cards

  function statsHTML(clip) {
    const parts = [];
    parts.push(`<span class="stat likes" title="좋아요">${ICONS.heart}${fmtCompact(clip.likes || 0)}</span>`);
    if (clip.rt > 0) parts.push(`<span class="stat" title="리트윗">${ICONS.rt}${fmtCompact(clip.rt)}</span>`);
    if (clip.replies > 0) parts.push(`<span class="stat" title="답글">${ICONS.reply}${fmtCompact(clip.replies)}</span>`);
    if (clip.views != null && clip.views !== undefined) {
      parts.push(`<span class="stat views" title="조회수">${ICONS.eye}${fmtCompact(clip.views)}</span>`);
    }
    return parts.join("");
  }

  function cardHTML(clip, rank) {
    const member = state.memberMap[clip.member] || {
      name: clip.member,
      color: "#8b8b96",
      emoji: "🎬",
    };
    const url = tweetUrl(clip);
    const thumb = thumbUrl(clip.thumb);
    const avatar = avatarUrl(clip.avatar);
    const dt = new Date(Number(clip.t) || 0);
    const timeText = Number.isFinite(dt.getTime()) && dt.getTime() > 0
      ? (state.sort === "popular"
          ? `${dateFmt.format(dt).slice(5).replace("-", ".")} ${timeFmt.format(dt)}`
          : timeFmt.format(dt))
      : "";
    const dur = clip.gif ? "GIF" : clip.dur > 0 ? fmtDur(clip.dur) : "";
    return (
      `<article class="card" data-member="${esc(clip.member)}" style="--mc:${member.color}">` +
        `<a class="thumb" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(member.name)} 클립 X에서 열기">` +
          (thumb ? `<img class="thumb-img-loading" src="${esc(thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : "") +
          `<span class="thumb-fallback" aria-hidden="true">${esc(member.emoji || "▶")}</span>` +
          `<span class="play-badge" aria-hidden="true">${ICONS.play}</span>` +
          (dur ? `<span class="dur-badge">${esc(dur)}</span>` : "") +
          (clip.tag ? `<span class="tag-badge">${esc(clip.tag)}</span>` : "") +
          (rank ? `<span class="rank-badge" aria-label="${rank}위">${rank}</span>` : "") +
        `</a>` +
        `<div class="card-body">` +
          `<div class="meta-row">` +
            `<span class="member-chip"><i class="dot"></i>${esc(member.name)}</span>` +
            (timeText ? `<time class="card-time">${esc(timeText)}</time>` : "") +
          `</div>` +
          (clip.text ? `<p class="card-text">${highlightText(clip.text)}</p>` : "") +
          `<div class="author-row">` +
            (avatar ? `<img class="author-avatar" src="${esc(avatar)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : "") +
            `<span class="author-name">${esc(clip.name || clip.handle || "작성자")}</span>` +
            (clip.handle ? `<span class="author-handle">@${esc(clip.handle)}</span>` : "") +
          `</div>` +
          `<div class="card-foot">` +
            `<div class="stats">${statsHTML(clip)}</div>` +
            `<div class="actions">` +
              `<button type="button" class="btn-copy" data-copy="${esc(url)}" aria-label="링크 복사">${ICONS.copy}<span>링크 복사</span></button>` +
              `<a class="btn-open" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="X에서 보기">X에서 보기${ICONS.external}</a>` +
            `</div>` +
          `</div>` +
        `</div>` +
      `</article>`
    );
  }

  function groupHTML(group, rank) {
    const rows = group.rows;
    const extra = rows.length - 1;
    if (!extra) return cardHTML(group.head, rank);
    const open = state.expanded.has(group.key);
    const toggleText = open ? "같은 장면 접기" : `같은 장면 ${extra}개 더 보기`;
    return (
      `<div class="scene-group" data-group="${esc(group.key)}">` +
        cardHTML(group.head, rank) +
        `<button type="button" class="group-toggle${open ? " is-open" : ""}" data-group-toggle="${esc(group.key)}" aria-expanded="${open}">` +
          ICONS.layers +
          `<span class="group-count">+${extra}</span>` +
          `<span class="group-toggle-text">${esc(toggleText)}</span>` +
          ICONS.chevron +
        `</button>` +
        `<div class="group-items"${open ? "" : " hidden"}>` +
          (open ? rows.slice(1).map((clip) => cardHTML(clip, 0)).join("") : "") +
        `</div>` +
      `</div>`
    );
  }

  function renderActiveChips() {
    if (!els.activeFilters) return;
    const chips = [];
    if (state.member !== "all") {
      const member = state.memberMap[state.member];
      chips.push({
        type: "member",
        label: "멤버",
        value: member ? member.short : state.member,
        color: member ? member.color : "",
      });
    }
    if (state.date !== "all") {
      chips.push({ type: "date", label: "날짜", value: dayShort(state.date), color: "" });
    }
    const query = state.query.trim();
    if (query) {
      chips.push({ type: "query", label: "검색", value: query, color: "" });
    }
    if (!chips.length) {
      els.activeFilters.hidden = true;
      els.activeFilters.innerHTML = "";
      return;
    }
    els.activeFilters.hidden = false;
    els.activeFilters.innerHTML =
      chips
        .map(
          (chip) =>
            `<button type="button" class="filter-chip" data-clear="${chip.type}" aria-label="${esc(chip.label)} 필터 해제"` +
            (chip.color ? ` style="--mc:${chip.color}"` : "") +
            `>` +
            `<span class="chip-key">${esc(chip.label)}</span>` +
            `<span class="chip-val">${esc(chip.value)}</span>` +
            `<span class="chip-x" aria-hidden="true">×</span>` +
            `</button>`
        )
        .join("") +
      `<button type="button" class="filter-reset" data-clear="all">필터 초기화</button>`;
  }

  function resultCountHTML(result) {
    const grouped = result.clipCount - result.sceneCount;
    if (grouped > 0) {
      return (
        `<strong>${result.sceneCount}</strong>개 장면 ` +
        `<span class="result-sub">· 클립 ${result.clipCount}개</span>`
      );
    }
    return `<strong>${result.clipCount}</strong>개 클립`;
  }

  function render() {
    const result = filteredGroups();
    const list = result.groups;
    const total = list.length;
    const shown = list.slice(0, state.limit);
    state.viewGroups = new Map();
    for (const group of shown) state.viewGroups.set(group.key, group);

    renderActiveChips();
    els.resultCount.innerHTML = resultCountHTML(result);
    const grouped = result.clipCount - result.sceneCount;
    els.resultCount.title = grouped > 0
      ? `중복 장면 ${grouped}개를 묶어 ${result.sceneCount}개 장면으로 보여요 (클립 ${result.clipCount}개)`
      : "";

    if (!state.clips.length) {
      els.feed.innerHTML =
        `<div class="empty"><strong>아직 모은 클립이 없어요</strong>첫 수집이 끝나면 여기에 클립이 나타나요. 잠시 뒤 새로고침해 주세요.</div>`;
      renderMore(total, shown.length);
      return;
    }
    if (!total) {
      els.feed.innerHTML =
        `<div class="empty"><strong>조건에 맞는 장면이 없어요</strong>다른 멤버나 날짜를 고르거나 검색어를 지워 보세요.</div>`;
      renderMore(total, shown.length);
      return;
    }

    let html = "";
    if (state.sort === "popular") {
      html =
        `<div class="grid">` +
        shown.map((group, i) => groupHTML(group, i + 1)).join("") +
        `</div>`;
    } else {
      const days = new Map();
      const dayTotals = new Map();
      for (const group of list) {
        const key = group.head.date || "";
        dayTotals.set(key, (dayTotals.get(key) || 0) + 1);
      }
      for (const group of shown) {
        const key = group.head.date || "";
        if (!days.has(key)) days.set(key, []);
        days.get(key).push(group);
      }
      const showHead = state.date === "all";
      for (const [date, groups] of days) {
        const label = dayLabel(date);
        const dayTotal = dayTotals.get(date) || groups.length;
        const grid = `<div class="grid">` + groups.map((group) => groupHTML(group, 0)).join("") + `</div>`;
        if (showHead && date) {
          html +=
            `<section class="day">` +
              `<h2 class="day-head">` +
                (label.rel ? `<span class="day-rel">${esc(label.rel)}</span>` : "") +
                `<span>${esc(label.text)}</span>` +
                `<span class="day-count">${dayTotal}개 장면</span>` +
              `</h2>` +
              grid +
            `</section>`;
        } else {
          html += grid;
        }
      }
    }
    els.feed.innerHTML = html;
    markLoadedImages();
    renderMore(total, shown.length);
  }

  function markLoadedImages() {
    for (const img of els.feed.querySelectorAll("img.thumb-img-loading")) {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add("loaded");
        img.classList.remove("thumb-img-loading");
      }
    }
  }

  function renderMore(total, shown) {
    const old = els.feed.querySelector(".more-wrap");
    if (old) old.remove();
    if (shown >= total) return;
    const wrap = document.createElement("div");
    wrap.className = "more-wrap";
    const remaining = total - shown;
    wrap.innerHTML = `<button type="button" class="more-btn" id="moreBtn">더 보기 · 남은 ${remaining}개</button>`;
    els.feed.appendChild(wrap);
  }

  function showSkeleton() {
    els.feed.innerHTML = "";
    if (els.skeleton) {
      els.skeleton.hidden = false;
      els.feed.appendChild(els.skeleton);
    }
    els.resultCount.textContent = "";
  }

  function showError(error) {
    if (els.skeleton) els.skeleton.hidden = true;
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    els.feed.innerHTML =
      `<div class="error-box"><strong>${offline ? "오프라인 상태예요" : "클립을 불러오지 못했어요"}</strong>` +
      `<div>${offline ? "인터넷에 연결된 뒤 다시 시도해 주세요." : "잠시 뒤 다시 시도해 주세요."}</div>` +
      `<button type="button" id="retryBtn">다시 불러오기</button></div>`;
    els.resultCount.textContent = "";
    console.error("[x-clips] load failed", error);
  }

  async function loadData({ manual = false } = {}) {
    if (state.loading) return;
    state.loading = true;
    els.refreshBtn.classList.add("spinning");
    if (!state.clips.length) showSkeleton();
    try {
      const res = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const doc = await res.json();
      state.limit = PAGE_SIZE;
      const cachedAt = await readCachedSync();
      let fromCache = res.headers.get("x-clips-cache") === "hit";
      if (!fromCache) {
        const swAnswer = await askServiceWorker();
        fromCache = swAnswer === null ? navigator.onLine === false : swAnswer;
      }
      if (fromCache) {
        state.offline = true;
        state.fromCache = true;
        if (cachedAt) state.lastSyncAt = cachedAt;
      } else {
        state.offline = false;
        state.fromCache = false;
        state.lastSyncAt = cachedAt || Date.now();
        writeStoredSync(state.lastSyncAt);
      }
      renderSyncBadge();
      ingest(doc);
      if (manual) {
        showToast(fromCache ? "저장된 스냅샷을 불러왔어요" : "최신 정보로 업데이트했어요");
      }
    } catch (error) {
      state.offline = navigator.onLine === false;
      renderSyncBadge();
      if (manual && state.clips.length) {
        showToast(state.offline ? "오프라인 상태예요" : "업데이트 실패 — 잠시 뒤 다시 시도해 주세요");
      } else {
        showError(error);
      }
    } finally {
      state.loading = false;
      els.refreshBtn.classList.remove("spinning");
    }
  }

  // ---------------------------------------------------------------- events

  els.memberPills.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-member]");
    if (!btn) return;
    const id = btn.getAttribute("data-member");
    if (id === state.member) return;
    state.member = id;
    state.limit = PAGE_SIZE;
    renderMemberPills();
    render();
    syncStickyMetrics();
  });

  els.datePills.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-date]");
    if (!btn) return;
    const date = btn.getAttribute("data-date");
    if (date === state.date) return;
    state.date = date;
    state.limit = PAGE_SIZE;
    renderDatePills();
    render();
  });

  if (els.activeFilters) {
    els.activeFilters.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-clear]");
      if (!btn) return;
      const type = btn.getAttribute("data-clear");
      if (type === "member") {
        state.member = "all";
        renderMemberPills();
      } else if (type === "date") {
        state.date = "all";
        renderDatePills();
      } else if (type === "query") {
        els.searchInput.value = "";
        els.searchClear.hidden = true;
        state.query = "";
      } else if (type === "all") {
        state.member = "all";
        state.date = "all";
        state.query = "";
        els.searchInput.value = "";
        els.searchClear.hidden = true;
        renderMemberPills();
        renderDatePills();
      } else {
        return;
      }
      state.limit = PAGE_SIZE;
      render();
      syncStickyMetrics();
    });
  }

  els.sortSegment.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-sort]");
    if (!btn) return;
    const sort = btn.getAttribute("data-sort");
    if (sort === state.sort) return;
    state.sort = sort;
    state.limit = PAGE_SIZE;
    for (const b of els.sortSegment.querySelectorAll("[data-sort]")) {
      b.setAttribute("aria-selected", String(b.getAttribute("data-sort") === sort));
    }
    render();
    if (window.scrollY > 260) {
      const top = els.controls.getBoundingClientRect().top + window.scrollY;
      if (top < window.scrollY) window.scrollTo({ top: Math.max(0, top - 4), behavior: "smooth" });
    }
  });

  function clearSearch(focus) {
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    state.query = "";
    state.limit = PAGE_SIZE;
    render();
    if (focus) els.searchInput.focus();
  }

  els.searchInput.addEventListener("input", () => {
    const value = els.searchInput.value;
    els.searchClear.hidden = !value;
    state.query = value;
    state.limit = PAGE_SIZE;
    render();
  });

  els.searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && els.searchInput.value) {
      event.preventDefault();
      clearSearch(true);
    }
  });

  els.searchClear.addEventListener("click", () => clearSearch(true));

  els.refreshBtn.addEventListener("click", () => loadData({ manual: true }));

  els.feed.addEventListener("click", async (event) => {
    const groupToggle = event.target.closest("[data-group-toggle]");
    if (groupToggle) {
      const key = groupToggle.getAttribute("data-group-toggle");
      const wrap = groupToggle.closest(".scene-group");
      const box = wrap && wrap.querySelector(".group-items");
      const view = state.viewGroups.get(key);
      if (!box || !view) return;
      const extra = view.rows.length - 1;
      const open = !state.expanded.has(key);
      if (open) {
        state.expanded.add(key);
        if (!box.childElementCount) {
          box.innerHTML = view.rows.slice(1).map((clip) => cardHTML(clip, 0)).join("");
          markLoadedImages();
        }
      } else {
        state.expanded.delete(key);
        box.innerHTML = "";
      }
      box.hidden = !open;
      groupToggle.setAttribute("aria-expanded", String(open));
      groupToggle.classList.toggle("is-open", open);
      const text = groupToggle.querySelector(".group-toggle-text");
      if (text) text.textContent = open ? "같은 장면 접기" : `같은 장면 ${extra}개 더 보기`;
      return;
    }
    const moreBtn = event.target.closest("#moreBtn");
    if (moreBtn) {
      state.limit += PAGE_SIZE;
      render();
      return;
    }
    if (event.target.closest("#retryBtn")) {
      loadData({ manual: false });
      return;
    }
    const copyBtn = event.target.closest("[data-copy]");
    if (!copyBtn) return;
    const url = copyBtn.getAttribute("data-copy") || "";
    if (!url) return;
    try {
      await copyToClipboard(url);
      copyBtn.classList.add("copied");
      copyBtn.innerHTML = `${ICONS.check}<span>복사됨</span>`;
      showToast("링크를 복사했어요");
      setTimeout(() => {
        copyBtn.classList.remove("copied");
        copyBtn.innerHTML = `${ICONS.copy}<span>링크 복사</span>`;
      }, 1600);
    } catch (error) {
      showToast("복사에 실패했어요");
    }
  });

  els.feed.addEventListener(
    "load",
    (event) => {
      const el = event.target;
      if (el && el.tagName === "IMG" && el.classList.contains("thumb-img-loading")) {
        el.classList.add("loaded");
        el.classList.remove("thumb-img-loading");
      }
    },
    true
  );

  els.feed.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (!img || img.tagName !== "IMG") return;
      if (img.closest(".thumb")) {
        img.remove();
      } else if (img.classList.contains("author-avatar")) {
        img.remove();
      }
    },
    true
  );

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) throw new Error("copy failed");
  }

  // mark thumb images so the load listener adds .loaded (opacity transition)
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(syncStickyMetrics);
    if (els.topbar) ro.observe(els.topbar);
    if (els.controls) ro.observe(els.controls);
  } else {
    window.addEventListener("resize", syncStickyMetrics);
  }

  syncStickyMetrics();

  state.lastSyncAt = readStoredSync();
  renderSyncBadge();

  window.addEventListener("offline", () => {
    state.offline = true;
    renderSyncBadge();
  });

  window.addEventListener("online", () => {
    state.offline = false;
    renderSyncBadge();
    if (state.fromCache || !state.clips.length) loadData();
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .catch(() => {});
    });
  }

  loadData();

  // auto refresh when tab comes back after 10 minutes
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 10 * 60 * 1000) {
      hiddenAt = 0;
      loadData();
    }
  });
})();

const REFRESH_INTERVAL_SEC = 30;
const STORAGE_KEY = "nar_mobile_last_valid_v11";
const ANALYTICS_STORAGE_KEY = "nar_mobile_last_analytics_v11";
const AUTH_REPO_KEY = "nar_mobile_private_repo_v11";
const AUTH_TOKEN_KEY = "nar_mobile_private_pat_v11";
const NOTIFY_PREF_KEY = "nar_mobile_notify_enabled_v1";
const IOS_TIP_DISMISSED_KEY = "nar_mobile_ios_tip_dismissed_v1";
const DEFAULT_PRIVATE_REPO = "shigetakamatsumoto-ops/nar-daily-private-feed";

const state = {
  todayJst: getTodayJstCompact(),
  selectedDate: getTodayJstCompact(),
  availableDates: [],
  activeTab: "today",
  repo: localStorage.getItem(AUTH_REPO_KEY) || DEFAULT_PRIVATE_REPO,
  token: localStorage.getItem(AUTH_TOKEN_KEY) || "",
  payload: null,
  lastValidPayload: loadJsonStorage(STORAGE_KEY),
  analytics: loadJsonStorage(ANALYTICS_STORAGE_KEY),
  fetchFailed: false,
  fetchErrorDetail: "",
  selectedVenue: "ALL",
  viewMode: "ALL",
  strategyMode: "BOTH",
  settlementMethod: "A",
  analyticsMethod: "A",
  countdown: REFRESH_INTERVAL_SEC,
  notifyEnabled: localStorage.getItem(NOTIFY_PREF_KEY) === "1",
  prevPickMap: new Map(),
  notifiedPrePost: new Set(),
  notifications: [],
};

const els = {
  dateSubtitle: document.getElementById("dateSubtitle"),
  btnAuth: document.getElementById("btnAuth"),
  authIcon: document.getElementById("authIcon"),
  authLabel: document.getElementById("authLabel"),
  btnNotify: document.getElementById("btnNotify"),
  notifyLabel: document.getElementById("notifyLabel"),
  btnRefresh: document.getElementById("btnRefresh"),
  refreshCountdown: document.getElementById("refreshCountdown"),
  cautionBanner: document.getElementById("cautionBanner"),
  cautionTitle: document.getElementById("cautionTitle"),
  cautionDetail: document.getElementById("cautionDetail"),
  metaStatus: document.getElementById("metaStatus"),
  metaPublished: document.getElementById("metaPublished"),
  metaCoverage: document.getElementById("metaCoverage"),
  metaBuyCount: document.getElementById("metaBuyCount"),
  authPanel: document.getElementById("authPanel"),
  btnCloseAuth: document.getElementById("btnCloseAuth"),
  inputRepo: document.getElementById("inputRepo"),
  inputToken: document.getElementById("inputToken"),
  btnSaveAuth: document.getElementById("btnSaveAuth"),
  btnClearAuth: document.getElementById("btnClearAuth"),
  iosInstallTip: document.getElementById("iosInstallTip"),
  btnDismissIos: document.getElementById("btnDismissIos"),
  dateSelect: document.getElementById("dateSelect"),
  tabToday: document.getElementById("tabToday"),
  tabAnalytics: document.getElementById("tabAnalytics"),
  nr2MethodTag: document.getElementById("nr2MethodTag"),
  nr3MethodTag: document.getElementById("nr3MethodTag"),
  nr2Counts: document.getElementById("nr2Counts"),
  nr2Money: document.getElementById("nr2Money"),
  nr2Roi: document.getElementById("nr2Roi"),
  nr3Counts: document.getElementById("nr3Counts"),
  nr3Money: document.getElementById("nr3Money"),
  nr3Roi: document.getElementById("nr3Roi"),
  venueChips: document.getElementById("venueChips"),
  raceList: document.getElementById("raceList"),
  analyticsUpdated: document.getElementById("analyticsUpdated"),
  cumComparisonBox: document.getElementById("cumComparisonBox"),
  forwardTierBox: document.getElementById("forwardTierBox"),
  dailyTableBox: document.getElementById("dailyTableBox"),
  venueTableBox: document.getElementById("venueTableBox"),
  upsetTableBox: document.getElementById("upsetTableBox"),
  oddsTableBox: document.getElementById("oddsTableBox"),
  anomalyBox: document.getElementById("anomalyBox"),
  notifyBadge: document.getElementById("notifyBadge"),
  notifyList: document.getElementById("notifyList"),
  toastStack: document.getElementById("toastStack"),
  manualFileInput: document.getElementById("manualFileInput"),
};

function getTodayJstCompact() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((p) => p.type === "year").value}${parts.find((p) => p.type === "month").value}${parts.find((p) => p.type === "day").value}`;
}

function formatDateLabel(yyyymmdd) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return yyyymmdd || "—";
  return `${yyyymmdd.slice(0, 4)}年${Number(yyyymmdd.slice(4, 6))}月${Number(yyyymmdd.slice(6, 8))}日`;
}

function formatJstTime(iso) {
  if (!iso) return "--:--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);
}

function formatJstHM(iso) {
  if (!iso) return "--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

function formatJstDateTime(iso) {
  if (!iso) return "未取得";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);
}

function loadJsonStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveJsonStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function escapeHtml(s) {
  return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function dedupeAndSortRaces(races) {
  const map = new Map();
  for (const r of races || []) {
    if (r && r.race_id) map.set(r.race_id, r);
  }
  return Array.from(map.values()).sort((a, b) => {
    const ta = a.post_time_jst || "";
    const tb = b.post_time_jst || "";
    return ta !== tb ? ta.localeCompare(tb) : a.race_id.localeCompare(b.race_id);
  });
}

async function fetchPrivateRepoJson(relPath) {
  if (!state.token) {
    throw new Error("AUTH_TOKEN_REQUIRED");
  }
  const url = `https://api.github.com/repos/${state.repo}/contents/${relPath}?ref=main&t=${Date.now()}`;
  const resp = await fetch(url, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${state.token}`,
      Accept: "application/vnd.github.raw+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!resp.ok) {
    throw new Error(`PRIVATE_API_HTTP_${resp.status} (${relPath})`);
  }
  return resp.json();
}

async function fetchAllPrivateData() {
  state.todayJst = getTodayJstCompact();
  const params = new URLSearchParams(window.location.search);
  const simulateError = params.get("simulate_error") === "1";

  if (!state.token) {
    els.authPanel.classList.remove("hidden");
    updateAuthUi();
    render();
    return;
  }

  try {
    if (simulateError) {
      throw new Error("SIMULATED_FETCH_FAILURE（検収テスト）");
    }

    // 1. Fetch index.json (available dates) & cumulative_stats.json
    try {
      const idx = await fetchPrivateRepoJson("data/index.json");
      if (idx && Array.isArray(idx.available_dates)) {
        state.availableDates = idx.available_dates.slice().reverse();
      }
    } catch {}

    try {
      const stats = await fetchPrivateRepoJson("data/cumulative_stats.json");
      if (stats && stats.cumulative) {
        state.analytics = stats;
        saveJsonStorage(ANALYTICS_STORAGE_KEY, stats);
      }
    } catch {}

    // 2. Fetch selected date's daily JSON (fallback to latest.json if today not yet published)
    let data = null;
    let dateMismatch = false;
    try {
      data = await fetchPrivateRepoJson(`data/daily/${state.selectedDate}.json`);
    } catch {
      data = await fetchPrivateRepoJson("data/latest.json");
      dateMismatch = data && data.date !== state.selectedDate;
    }

    if (!data || !Array.isArray(data.races)) {
      throw new Error("INVALID_PRIVATE_FEED_SCHEMA");
    }
    data.races = dedupeAndSortRaces(data.races);
    if (!state.availableDates.includes(data.date)) {
      state.availableDates = [data.date, ...state.availableDates];
    }

    state.fetchFailed = false;
    state.fetchErrorDetail = dateMismatch
      ? `${formatDateLabel(state.selectedDate)}の配信未生成のため直近開催(${formatDateLabel(data.date)})を表示中`
      : "";
    state.payload = data;
    state.lastValidPayload = data;
    saveJsonStorage(STORAGE_KEY, data);

    evaluateNotifications(data);
    render();
  } catch (err) {
    state.fetchFailed = true;
    state.fetchErrorDetail = `${err.message || err}（確認時刻 ${formatJstTime(new Date().toISOString())} JST）`;
    if (!state.payload && state.lastValidPayload) {
      state.payload = state.lastValidPayload;
    }
    pushToast("注意：非公開データの取得に失敗しました。直近の有効データを保持表示中です。", true);
    render();
  }
}

function evaluateNotifications(data) {
  const nowMs = Date.now();
  const isFirst = state.prevPickMap.size === 0;
  for (const r of data.races) {
    const sig = JSON.stringify({ nr2: (r.nr2 || []).map((p) => p.horse), nr3: (r.nr3 || []).map((p) => p.horse) });
    const hasPick = (r.nr2?.length || 0) + (r.nr3?.length || 0) > 0;
    const prev = state.prevPickMap.get(r.race_id);
    if (!isFirst && prev !== undefined && prev !== sig) {
      const horses = Array.from(new Set([...(r.nr2 || []).map((p) => p.horse), ...(r.nr3 || []).map((p) => p.horse)]));
      emitNotification(
        hasPick ? `買い目更新: ${r.venue}${r.race_no}R` : `買い目取消: ${r.venue}${r.race_no}R`,
        hasPick ? `複勝 #${horses.join(", #")}（取得 ${r.odds_time_hhmmss || "--:--"}）` : "最新オッズで見送りへ変更"
      );
    }
    state.prevPickMap.set(r.race_id, sig);
    if (hasPick && r.post_time_jst) {
      const minsLeft = (new Date(r.post_time_jst).getTime() - nowMs) / 60000;
      for (const mark of [10, 5]) {
        const key = `${r.race_id}_T${mark}`;
        if (minsLeft > 0 && minsLeft <= mark && !state.notifiedPrePost.has(key)) {
          state.notifiedPrePost.add(key);
          const horses = Array.from(new Set([...(r.nr2 || []).map((p) => p.horse), ...(r.nr3 || []).map((p) => p.horse)]));
          emitNotification(`発走${Math.ceil(minsLeft)}分前: ${r.venue}${r.race_no}R`, `買い目 複勝 #${horses.join(", #")}`);
        }
      }
    }
  }
}

function emitNotification(title, body) {
  const t = formatJstTime(new Date().toISOString());
  state.notifications.unshift({ time: t, title, body });
  if (state.notifications.length > 30) state.notifications.pop();
  renderNotifications();
  pushToast(`${title} — ${body}`, false);
  if (state.notifyEnabled && "Notification" in window && Notification.permission === "granted") {
    try { new Notification(title, { body, icon: "./icons/icon-192.png" }); } catch {}
  }
}

function pushToast(text, isWarn) {
  const el = document.createElement("div");
  el.className = `toast ${isWarn ? "warn" : ""}`;
  el.textContent = text;
  els.toastStack.appendChild(el);
  setTimeout(() => el.remove(), 5500);
}

function renderNotifications() {
  els.notifyBadge.textContent = String(state.notifications.length);
  els.notifyList.innerHTML = state.notifications.length
    ? state.notifications.map((n) => `<div class="notify-item"><span class="mono muted">[${escapeHtml(n.time)}]</span> <strong>${escapeHtml(n.title)}</strong> ${escapeHtml(n.body)}</div>`).join("")
    : `<p class="muted">まだ通知はありません。</p>`;
}

function updateAuthUi() {
  const hasToken = Boolean(state.token);
  els.authIcon.textContent = hasToken ? "🔓" : "🔒";
  els.authLabel.textContent = hasToken ? "認証済" : "未認証";
  els.btnAuth.classList.toggle("active", hasToken);
  els.btnCloseAuth.classList.toggle("hidden", !hasToken && !state.payload);
  els.inputRepo.value = state.repo;
}

function renderDateSelect() {
  const dates = Array.from(new Set([state.todayJst, ...(state.availableDates || [])])).sort().reverse();
  els.dateSelect.innerHTML = dates
    .map((d) => `<option value="${escapeHtml(d)}" ${d === state.selectedDate ? "selected" : ""}>${d}${d === state.todayJst ? " (当日)" : ""}</option>`)
    .join("");
}

function render() {
  updateAuthUi();
  renderDateSelect();
  els.tabToday.classList.toggle("hidden", state.activeTab !== "today");
  els.tabAnalytics.classList.toggle("hidden", state.activeTab !== "analytics");

  const data = state.payload;
  const displayDate = data ? data.date : state.selectedDate;
  const vCount = data ? (data.venues || []).length : 0;
  els.dateSubtitle.textContent = `${formatDateLabel(displayDate)}（JST自動判定・全${vCount}場・非公開認証配信）`;

  const serverCaution = Boolean(data && (data.feed_status?.notice === "注意" || (data.summary?.caution_races || 0) > 0 || (data.summary?.snapshot_mismatch_races || 0) > 0));
  const showCaution = state.fetchFailed || serverCaution;
  if (showCaution) {
    els.cautionBanner.classList.remove("hidden");
    const lastAt = data ? formatJstDateTime(data.published_at_jst || data.generated_at_jst) : "なし";
    if (state.fetchFailed) {
      els.cautionTitle.textContent = "注意：非公開配信データの最新取得に失敗しました";
      els.cautionDetail.textContent = `前回の有効データ（最終更新: ${lastAt}）を保持表示中。最新情報として扱わないでください。${state.fetchErrorDetail}`;
    } else if ((data?.summary?.snapshot_mismatch_races || 0) > 0) {
      els.cautionTitle.textContent = `注意：選定時と表示時のスナップショット不一致レースが ${data.summary.snapshot_mismatch_races}R あります`;
      els.cautionDetail.textContent = "対象レースでは選定時オッズと最新表示オッズを分離表示しています。混同しないでください。";
    } else {
      els.cautionTitle.textContent = "注意：一部オッズ取得に遅延・欠損があります";
      els.cautionDetail.textContent = `直近有効オッズと取得時刻を保持表示中（最終更新: ${lastAt}）。`;
    }
    els.metaStatus.textContent = "注意";
    els.metaStatus.className = "status-pill caution";
  } else if (data) {
    els.cautionBanner.classList.add("hidden");
    els.metaStatus.textContent = data.status === "NON_RACE_DAY" ? "非開催日" : "認証・正常";
    els.metaStatus.className = "status-pill ok";
  } else {
    els.cautionBanner.classList.add("hidden");
    els.metaStatus.textContent = state.token ? "読込中" : "認証待ち";
    els.metaStatus.className = "status-pill pending";
  }

  if (data) {
    els.metaPublished.textContent = formatJstTime(data.published_at_jst || data.generated_at_jst);
    els.metaCoverage.textContent = `${data.summary?.ready_races ?? 0} / ${data.summary?.total_races ?? data.races.length}R`;
    els.metaBuyCount.textContent = `${data.summary?.buy_races ?? 0}R / 不一致${data.summary?.snapshot_mismatch_races ?? 0}R`;
    renderTodayTab(data);
  } else {
    els.raceList.innerHTML = `<div class="empty-state">${state.token ? "非公開リポジトリからデータを読込中です..." : "上の「個人専用・非公開データ接続」にRead-Only PATを入力するか、下部の手動JSON読込をご利用ください。"}</div>`;
  }

  renderAnalyticsTab();
}

function renderTodayTab(data) {
  const isB = state.settlementMethod === "B";
  const vs = isB ? (data.summary?.virtual_settlement_b || {}) : (data.summary?.virtual_settlement_a || data.summary?.virtual_settlement || {});
  const tagText = isB ? "方式B：中止オッズ判定反映" : "方式A：NR01原戦略封印";
  els.nr2MethodTag.textContent = tagText;
  els.nr3MethodTag.textContent = tagText;

  const s2 = vs["NR01-2"] || {};
  const s3 = vs["NR01-3"] || {};
  const fmtTodayCounts = (st) => `${st.total_picks ?? 0}点 (済${st.settled_picks ?? 0} / 的中${st.hits ?? 0} / ${fmtPct(st.hit_rate)})`;
  const fmtTodayMoney = (st) => {
    const p = st.profit_yen != null ? `${st.profit_yen >= 0 ? "+" : ""}${Number(st.profit_yen).toLocaleString()}円` : "—";
    return `${(st.stake_yen ?? 0).toLocaleString()} / ${(st.payout_yen ?? 0).toLocaleString()}円 (${p})`;
  };
  const fmtTodayRoiHp = (st) => {
    const roiStr = st.roi != null ? `${(st.roi * 100).toFixed(1)}%` : "—";
    const maxStr = st.max_payout_yen != null ? `最大${Number(st.max_payout_yen).toLocaleString()}円` : "最大—";
    const hp5 = st.high_payout_ge_500_count ?? 0;
    const hp10 = st.high_payout_ge_1000_count ?? 0;
    return `${roiStr} / ${maxStr} / ≥500:${hp5} ≥1000:${hp10}`;
  };
  els.nr2Counts.textContent = fmtTodayCounts(s2);
  els.nr2Money.textContent = fmtTodayMoney(s2);
  els.nr2Roi.textContent = fmtTodayRoiHp(s2);
  els.nr3Counts.textContent = fmtTodayCounts(s3);
  els.nr3Money.textContent = fmtTodayMoney(s3);
  els.nr3Roi.textContent = fmtTodayRoiHp(s3);

  if (data.status === "NON_RACE_DAY" || !data.races.length) {
    els.venueChips.innerHTML = `<button class="chip active" data-venue="ALL" type="button">非開催日 (0)</button>`;
    els.raceList.innerHTML = `<div class="empty-state">本日（${formatDateLabel(data.date)}）は対象となる平地地方競馬の開催がありません（${escapeHtml(data.reason || "NON_RACE_DAY")}）。</div>`;
    return;
  }

  const venues = data.venues || [];
  if (state.selectedVenue !== "ALL" && !venues.includes(state.selectedVenue)) state.selectedVenue = "ALL";
  els.venueChips.innerHTML = [
    `<button class="chip ${state.selectedVenue === "ALL" ? "active" : ""}" data-venue="ALL" type="button">全競馬場 (${data.races.length})</button>`,
    ...venues.map((v) => {
      const cnt = data.races.filter((r) => r.venue === v).length;
      const buyCnt = data.races.filter((r) => r.venue === v && ((r.nr2?.length || 0) + (r.nr3?.length || 0) > 0)).length;
      return `<button class="chip ${state.selectedVenue === v ? "active" : ""}" data-venue="${escapeHtml(v)}" type="button">${escapeHtml(v)} (${cnt}${buyCnt ? `・買${buyCnt}` : ""})</button>`;
    }),
  ].join("");

  const nowMs = Date.now();
  const filtered = data.races.filter((r) => {
    if (state.selectedVenue !== "ALL" && r.venue !== state.selectedVenue) return false;
    const hasBuy = (r.nr2?.length || 0) + (r.nr3?.length || 0) > 0;
    const isStarted = r.race_started || (Number.isFinite(new Date(r.post_time_jst).getTime()) && nowMs >= new Date(r.post_time_jst).getTime());
    if (state.viewMode === "BUY" && !hasBuy) return false;
    if (state.viewMode === "UPCOMING" && isStarted) return false;
    if (state.viewMode === "SETTLED" && !r.result_available) return false;
    return true;
  });

  els.raceList.innerHTML = filtered.length
    ? filtered.map((r) => renderRaceCard(r, nowMs)).join("")
    : `<div class="empty-state">絞り込み条件に一致するレースはありません。</div>`;
}

function renderRaceCard(r, nowMs) {
  const postMs = new Date(r.post_time_jst).getTime();
  const minsLeft = Number.isFinite(postMs) ? Math.round((postMs - nowMs) / 60000) : null;
  const isStarted = r.race_started || (minsLeft !== null && minsLeft <= 0);
  const mismatch = r.snapshot_match === false;
  const isCaution = state.fetchFailed || r.is_stale || r.display_notice === "注意" || mismatch;
  const hasBuy = (r.nr2?.length || 0) + (r.nr3?.length || 0) > 0;

  let countdownHtml = "";
  if (r.result_available) countdownHtml = `<span class="countdown-pill locked">確定済</span>`;
  else if (isStarted) countdownHtml = `<span class="countdown-pill locked">発走済・ロック</span>`;
  else if (minsLeft !== null) countdownHtml = `<span class="countdown-pill ${minsLeft <= 15 ? "soon" : ""}">発走まで ${minsLeft}分</span>`;

  const judgeClass = hasBuy ? "buy" : (r.odds_acquired_at_jst ? "skip" : "wait");
  const acqText = r.odds_acquired_at_jst
    ? `表示オッズ取得: ${formatJstTime(r.odds_acquired_at_jst)} JST (${escapeHtml(r.slot || "")})`
    : "発走前オッズ未取得";
  const selText = mismatch && r.selection_acquired_at_jst
    ? `<span>選定時取得: ${formatJstTime(r.selection_acquired_at_jst)} JST</span>`
    : "";

  const cautionHtml = isCaution
    ? `<div class="race-caution-note"><strong>【注意】</strong> ${escapeHtml(
        state.fetchFailed
          ? `最新取得失敗のため前回有効オッズ（${formatJstDateTime(r.odds_acquired_at_jst)}）を保持表示中。最新扱い禁止。`
          : (mismatch ? `選定スナップショットと表示スナップショットが不一致です（選定時オッズと最新表示オッズを混同しないでください）。` : r.notice_detail)
      )}</div>`
    : "";

  let picksHtml = "";
  if (hasBuy) {
    const blocks = [];
    if (state.strategyMode === "BOTH" || state.strategyMode === "NR01-2") blocks.push(renderStrategyBlock("NR01-2（上位2点）", r.nr2 || [], mismatch));
    if (state.strategyMode === "BOTH" || state.strategyMode === "NR01-3") blocks.push(renderStrategyBlock("NR01-3（上位3点）", r.nr3 || [], mismatch));
    picksHtml = `<div class="picks-wrap">${blocks.join("")}</div>`;
  } else if (r.odds_acquired_at_jst) {
    picksHtml = `<div class="race-submeta"><span>見送り（${escapeHtml(r.nr01_2_reason || "SKIP")}）</span></div>`;
  }

  return `
    <article class="race-card ${hasBuy ? "has-buy" : ""} ${isCaution ? "is-caution" : ""} ${isStarted ? "is-started" : ""}">
      <div class="race-head">
        <div class="race-title-group">
          <span class="post-time mono">${formatJstHM(r.post_time_jst)}</span>
          <span class="venue-badge">${escapeHtml(r.venue)}</span>
          <span class="race-no mono">${r.race_no}R</span>
          ${countdownHtml}
        </div>
        <div class="race-badges">
          ${mismatch ? `<span class="judge-badge caution">選定≠表示不一致</span>` : ""}
          ${isCaution && !mismatch ? `<span class="judge-badge caution">注意</span>` : ""}
          <span class="judge-badge ${judgeClass}">${escapeHtml(r.race_judgment)}</span>
        </div>
      </div>
      <div class="race-submeta mono">
        <span>${acqText}</span>
        ${selText}
        <span>出走 ${r.active_starter_count || "-"}頭</span>
        ${r.scratched_numbers?.length ? `<span>公式取消/除外: #${r.scratched_numbers.join(", #")}</span>` : ""}
      </div>
      ${cautionHtml}
      ${picksHtml}
    </article>
  `;
}

function renderStrategyBlock(label, picks, mismatch) {
  if (!picks.length) return `<div><div class="strat-section-label"><span>${escapeHtml(label)}</span><span>見送り</span></div></div>`;
  return `
    <div>
      <div class="strat-section-label"><span>${escapeHtml(label)}</span><span class="mono">複勝 各100円</span></div>
      ${picks.map((p) => renderPickRow(p, mismatch)).join("")}
    </div>
  `;
}

function renderPickRow(p, mismatch) {
  const isStop = !p.method_b_eligible;
  const st = String(p.result_status || "PENDING");
  let resBadge = `<span class="result-chip pending">結果待ち</span>`;
  if (st === "HIT") resBadge = `<span class="result-chip hit">的中 +${(p.payout_yen ?? 0).toLocaleString()}円</span>`;
  else if (st.startsWith("REFUND")) resBadge = `<span class="result-chip pending">返還 ${(p.refund_yen ?? 100).toLocaleString()}円</span>`;
  else if (st === "MISS_DNF") resBadge = `<span class="result-chip miss">競走中止・不的中</span>`;
  else if (st === "MISS") resBadge = `<span class="result-chip miss">不的中 0円</span>`;
  const selOddsHtml = mismatch && p.selection_odds_low != null
    ? `<div class="metric-box"><span class="metric-label">選定時オッズ (方式A)</span><span class="metric-val mono">${Number(p.selection_odds_low).toFixed(1)}倍 (EV ${Number(p.ev_at_selection || 0).toFixed(2)})</span></div>`
    : "";

  return `
    <div class="pick-row ${isStop ? "stop-alert" : ""}">
      <div class="horse-num mono">${p.horse}</div>
      <div class="pick-metrics">
        <div class="metric-box">
          <span class="metric-label">表示オッズ（複勝）</span>
          <span class="metric-val mono">${Number(p.odds_low).toFixed(1)}〜${Number(p.odds_high).toFixed(1)}倍</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">中止オッズ（上限10倍）</span>
          <span class="metric-val mono stop-val">${p.stop_odds != null ? `${Number(p.stop_odds).toFixed(1)}倍未満` : "—"}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">表示EV / 確率</span>
          <span class="metric-val mono ev-good">${Number(p.ev_low).toFixed(2)} (${(Number(p.prob) * 100).toFixed(1)}%)</span>
        </div>
        ${selOddsHtml}
      </div>
      <div class="pick-right">
        <span class="decision-chip ${isStop ? "stop" : "ok"}">${escapeHtml(p.decision_label)}</span>
        ${resBadge}
      </div>
    </div>
  `;
}

function fmtPct(v) { return v == null ? "—" : `${(v * 100).toFixed(1)}%`; }
function fmtYen(v) { return v == null ? "—" : `${Number(v).toLocaleString()}円`; }
function fmtProfit(v) {
  if (v == null) return "—";
  const cls = v > 0 ? "pos" : (v < 0 ? "neg" : "");
  return `<span class="${cls}">${v >= 0 ? "+" : ""}${Number(v).toLocaleString()}円</span>`;
}

function fmtHighPayout(st) {
  if (!st || st.high_payout_ge_500_count == null) return "—";
  const c5 = st.high_payout_ge_500_count ?? 0;
  const r5 = st.high_payout_ge_500_rate != null ? `${(st.high_payout_ge_500_rate * 100).toFixed(1)}%` : "—";
  const c10 = st.high_payout_ge_1000_count ?? 0;
  const r10 = st.high_payout_ge_1000_rate != null ? `${(st.high_payout_ge_1000_rate * 100).toFixed(1)}%` : "—";
  return `≥500:${c5}(${r5}) / ≥1000:${c10}(${r10})`;
}

function renderAnalyticsTab() {
  const an = state.analytics;
  if (!an || !an.cumulative) {
    els.cumComparisonBox.innerHTML = `<p class="muted">累積成績データ（cumulative_stats.json）が未読込です。</p>`;
    return;
  }
  els.analyticsUpdated.textContent = `更新: ${formatJstDateTime(an.generated_at_jst)}（${(an.days_included || []).length}日分）`;

  // 1. Cumulative A vs B comparison (with ADD-01 refund & effective stake separation + N05 max payout & high-payout freq)
  const ca = an.cumulative.method_a_original || {};
  const cb = an.cumulative.method_b_stop_filtered || {};
  const rows = [];
  for (const sid of ["NR01-2", "NR01-3"]) {
    for (const [lbl, st] of [["A: 原戦略", ca[sid]], ["B: 中止反映", cb[sid]]]) {
      if (!st) continue;
      const validN = st.valid_tickets ?? st.settled_tickets ?? 0;
      const refN = st.refunded_tickets ?? 0;
      const effStake = st.effective_stake_yen ?? st.stake_yen ?? 0;
      const refYen = st.refund_yen ?? 0;
      rows.push(`<tr><td>${sid}</td><td>${lbl}</td><td class="mono">${validN}${refN ? ` (返${refN})` : ""}</td><td class="mono">${st.hits}</td><td class="mono">${fmtPct(st.hit_rate)}</td><td class="mono">${fmtYen(effStake)}${refYen ? ` / 返${fmtYen(refYen)}` : ""}</td><td class="mono">${fmtYen(st.payout_yen)}</td><td class="mono">${fmtProfit(st.profit_yen)}</td><td class="mono">${st.roi == null ? "算出対象外" : fmtPct(st.roi)}</td><td class="mono">${fmtYen(st.max_payout_yen)}</td><td class="mono">${fmtHighPayout(st)}</td></tr>`);
    }
  }
  els.cumComparisonBox.innerHTML = `<table class="stats-table"><thead><tr><th>戦略</th><th>方式</th><th>有効点数</th><th>的中</th><th>的中率</th><th>有効投資</th><th>払戻</th><th>収支</th><th>回収率</th><th>最大払戻</th><th>高配当頻度</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;

  // 1b. ADD-03 Forward verification tier breakdown (A Strict FORWARD / B Deadline Missed / C Excluded)
  const ft = an.forward_tiers?.method_a_original;
  if (els.forwardTierBox && ft) {
    const fRows = [];
    for (const sid of ["NR01-2", "NR01-3"]) {
      for (const [tk, tl] of [
        ["tier_a_strict_forward", "区分A: 厳密FORWARD"],
        ["tier_b_prerace_deadline_missed", "区分B: 発走前・締切未達"],
        ["all_prerace", "合計 (A+B 全発走前)"],
      ]) {
        const st = ft[tk]?.[sid];
        if (!st) continue;
        fRows.push(`<tr><td>${sid}</td><td>${tl}</td><td class="mono">${st.valid_races ?? 0}R</td><td class="mono">${st.valid_tickets ?? 0}</td><td class="mono">${st.hits ?? 0}</td><td class="mono">${fmtPct(st.hit_rate)}</td><td class="mono">${fmtYen(st.effective_stake_yen)}</td><td class="mono">${fmtYen(st.payout_yen)}</td><td class="mono">${fmtProfit(st.profit_yen)}</td><td class="mono">${st.roi == null ? "算出対象外" : fmtPct(st.roi)}</td><td class="mono">${fmtYen(st.max_payout_yen)}</td><td class="mono">${fmtHighPayout(st)}</td></tr>`);
      }
    }
    const cNote = an.forward_verification_policy?.excluded_note || "区分C（確定オッズ過去再現・2026-12-10）は前向き検証累積から除外。";
    els.forwardTierBox.innerHTML = `<table class="stats-table"><thead><tr><th>戦略</th><th>検証区分</th><th>対象R</th><th>有効点</th><th>的中</th><th>的中率</th><th>有効投資</th><th>払戻</th><th>収支</th><th>回収率</th><th>最大払戻</th><th>高配当頻度</th></tr></thead><tbody>${fRows.join("")}</tbody></table><p class="muted" style="margin-top:8px;font-size:12px;">※ ${escapeHtml(cNote)}</p>`;
  }

  // 2. Daily Profit, ROI, Hit Rate, Max Payout & High-Payout Freq
  const fmtDayCell = (st) => {
    const t = st.valid_tickets ?? 0;
    const h = st.hits ?? 0;
    const hr = fmtPct(st.hit_rate);
    const mp = st.max_payout_yen != null ? `最大${Number(st.max_payout_yen).toLocaleString()}円` : "最大—";
    const hp = st.high_payout_ge_500_count != null ? `≥500:${st.high_payout_ge_500_count}` : "";
    return `${t}点/的中${h}(${hr}) / ${fmtProfit(st.profit_yen)} (${fmtPct(st.roi)}) / ${mp}${hp ? `・${hp}` : ""}`;
  };
  const dRows = (an.daily || []).map((d) => {
    const a2 = d.method_a?.["NR01-2"] || {};
    const b2 = d.method_b?.["NR01-2"] || {};
    const a3 = d.method_a?.["NR01-3"] || {};
    const b3 = d.method_b?.["NR01-3"] || {};
    return `<tr><td class="mono">${d.date}</td><td class="mono">${d.predicted_races}/${d.total_races}R</td><td class="mono">${fmtDayCell(a2)}</td><td class="mono">${fmtDayCell(b2)}</td><td class="mono">${fmtDayCell(a3)}</td><td class="mono">${fmtDayCell(b3)}</td></tr>`;
  }).join("");
  els.dailyTableBox.innerHTML = `<table class="stats-table"><thead><tr><th>開催日</th><th>予想R</th><th>NR01-2 (A原戦略)</th><th>NR01-2 (B中止反映)</th><th>NR01-3 (A原戦略)</th><th>NR01-3 (B中止反映)</th></tr></thead><tbody>${dRows}</tbody></table>`;

  // 3. Breakdowns (Venue, Upset Band, Odds Band)
  const mKey = state.analyticsMethod === "B" ? "method_b_stop_filtered" : "method_a_original";
  const renderBreakdownTable = (obj, colName) => {
    const keys = Object.keys(obj || {});
    if (!keys.length) return `<p class="muted">データなし</p>`;
    const body = keys.map((k) => {
      const s2 = obj[k]["NR01-2"] || {};
      const s3 = obj[k]["NR01-3"] || {};
      return `<tr><td>${escapeHtml(k)}</td><td class="mono">${s2.settled_tickets ?? 0}点 / 的中${s2.hits ?? 0}</td><td class="mono">${fmtProfit(s2.profit_yen)} (${fmtPct(s2.roi)})</td><td class="mono">${s3.settled_tickets ?? 0}点 / 的中${s3.hits ?? 0}</td><td class="mono">${fmtProfit(s3.profit_yen)} (${fmtPct(s3.roi)})</td></tr>`;
    }).join("");
    return `<table class="stats-table"><thead><tr><th>${colName}</th><th>NR01-2 点数/的中</th><th>NR01-2 収支(回収率)</th><th>NR01-3 点数/的中</th><th>NR01-3 収支(回収率)</th></tr></thead><tbody>${body}</tbody></table>`;
  };
  els.venueTableBox.innerHTML = renderBreakdownTable(an.breakdowns?.by_venue?.[mKey], "競馬場");
  els.upsetTableBox.innerHTML = renderBreakdownTable(an.breakdowns?.by_upset_band?.[mKey], "波乱度帯");
  els.oddsTableBox.innerHTML = renderBreakdownTable(an.breakdowns?.by_odds_band?.[mKey], "複勝オッズ帯");

  // 4. Anomalies
  const am = an.anomalies || {};
  const tiles = [
    ["予想済 / 全R", `${am.predicted_races ?? 0} / ${am.total_races ?? 0}R`, false],
    ["未取得・未予想R", `${am.unpredicted_races ?? 0}R`, (am.unpredicted_races ?? 0) > 0],
    ["未精算点数 (A / B)", `${am.pending_tickets_a ?? 0} / ${am.pending_tickets_b ?? 0}`, (am.pending_tickets_a ?? 0) > 0],
    ["欠損枠 (MISSED)", `${am.missed_slots ?? 0}`, (am.missed_slots ?? 0) > 0],
    ["取得失敗 (FAILED)", `${am.failed_slots ?? 0}`, (am.failed_slots ?? 0) > 0],
    ["選定≠表示不一致R", `${am.snapshot_mismatch_races ?? 0}R`, (am.snapshot_mismatch_races ?? 0) > 0],
  ];
  els.anomalyBox.innerHTML = tiles.map(([k, v, w]) => `<div class="anomaly-tile ${w ? "warn" : ""}"><span>${k}</span><strong class="mono">${v}</strong></div>`).join("");
}

function setupListeners() {
  document.querySelectorAll(".main-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".main-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.activeTab = btn.dataset.tab;
      render();
    });
  });

  els.btnAuth.addEventListener("click", () => {
    els.authPanel.classList.toggle("hidden");
    updateAuthUi();
  });
  els.btnCloseAuth.addEventListener("click", () => els.authPanel.classList.add("hidden"));

  els.btnSaveAuth.addEventListener("click", () => {
    const repo = els.inputRepo.value.trim() || DEFAULT_PRIVATE_REPO;
    const tok = els.inputToken.value.trim();
    if (!tok) {
      pushToast("Read-Only PATを入力してください。", true);
      return;
    }
    state.repo = repo;
    state.token = tok;
    localStorage.setItem(AUTH_REPO_KEY, repo);
    localStorage.setItem(AUTH_TOKEN_KEY, tok);
    els.inputToken.value = "";
    els.authPanel.classList.add("hidden");
    pushToast("非公開リポジトリへの個人認証を保存しました。データ取得を開始します。", false);
    fetchAllPrivateData();
  });

  els.btnClearAuth.addEventListener("click", () => {
    state.token = "";
    state.payload = null;
    state.lastValidPayload = null;
    state.analytics = null;
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ANALYTICS_STORAGE_KEY);
    pushToast("認証トークンと端末キャッシュを削除しました。", false);
    els.authPanel.classList.remove("hidden");
    render();
  });

  els.dateSelect.addEventListener("change", () => {
    state.selectedDate = els.dateSelect.value;
    fetchAllPrivateData();
  });

  els.venueChips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-venue]");
    if (!btn) return;
    state.selectedVenue = btn.dataset.venue;
    render();
  });

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.viewMode = btn.dataset.mode;
      render();
    });
  });

  document.querySelectorAll("[data-strat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-strat]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.strategyMode = btn.dataset.strat;
      render();
    });
  });

  document.querySelectorAll(".method-seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".method-seg").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.settlementMethod = btn.dataset.method;
      render();
    });
  });

  document.querySelectorAll(".an-method-seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".an-method-seg").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.analyticsMethod = btn.dataset.anMethod;
      renderAnalyticsTab();
    });
  });

  els.btnRefresh.addEventListener("click", () => {
    state.countdown = REFRESH_INTERVAL_SEC;
    fetchAllPrivateData();
  });

  els.btnNotify.addEventListener("click", async () => {
    if (!state.notifyEnabled) {
      if ("Notification" in window && Notification.permission === "default") {
        try { await Notification.requestPermission(); } catch {}
      }
      state.notifyEnabled = true;
      localStorage.setItem(NOTIFY_PREF_KEY, "1");
      pushToast("通知ON（新規買い目・変更・発走前をお知らせします）", false);
    } else {
      state.notifyEnabled = false;
      localStorage.setItem(NOTIFY_PREF_KEY, "0");
      pushToast("通知OFFにしました", false);
    }
    els.btnNotify.classList.toggle("active", state.notifyEnabled);
    els.notifyLabel.textContent = state.notifyEnabled ? "通知ON" : "通知OFF";
  });

  els.btnDismissIos.addEventListener("click", () => {
    els.iosInstallTip.classList.add("hidden");
    localStorage.setItem(IOS_TIP_DISMISSED_KEY, "1");
  });

  els.manualFileInput.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      for (const f of files) {
        const obj = JSON.parse(await f.text());
        if (obj.schema_version === "NAR-CUMULATIVE-ANALYTICS-V1.1" || obj.cumulative) {
          state.analytics = obj;
          saveJsonStorage(ANALYTICS_STORAGE_KEY, obj);
        } else if (Array.isArray(obj.races)) {
          obj.races = dedupeAndSortRaces(obj.races);
          state.payload = obj;
          state.lastValidPayload = obj;
          state.selectedDate = obj.date || state.todayJst;
          state.fetchFailed = false;
          saveJsonStorage(STORAGE_KEY, obj);
        }
      }
      els.authPanel.classList.add("hidden");
      pushToast(`手動JSON ${files.length}件を読み込みました`, false);
      render();
    } catch (err) {
      pushToast(`JSON読込エラー: ${err.message}`, true);
    }
  });
}

function init() {
  setupListeners();
  els.btnNotify.classList.toggle("active", state.notifyEnabled);
  els.notifyLabel.textContent = state.notifyEnabled ? "通知ON" : "通知OFF";
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone && localStorage.getItem(IOS_TIP_DISMISSED_KEY) !== "1") {
    els.iosInstallTip.classList.remove("hidden");
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  fetchAllPrivateData();
  setInterval(() => {
    state.countdown -= 1;
    if (state.countdown <= 0) {
      state.countdown = REFRESH_INTERVAL_SEC;
      if (state.token) fetchAllPrivateData();
    }
    els.refreshCountdown.textContent = `${state.countdown}s`;
  }, 1000);
}

init();

/* 学生成绩数据分析与可视化系统 · 前端逻辑（纯原生 JS + SVG） */
const NS = "http://www.w3.org/2000/svg";
const PALETTE = ["#4f46e5", "#2563eb", "#0891b2", "#0d9488", "#d97706", "#db2777", "#7c3aed", "#65a30d"];

const S = {
  analysis: null,
  module: "overview",
  query: "",
  sortKey: "average",
  sortDir: "desc",
  uploadTab: "csv"
};

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v === undefined || v === null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const num = (v) => Number(v === undefined || v === null || v === "" ? 0 : v);
const fmt = (v, d = 2) => num(v).toFixed(d);
const scoreText = (v) => (v === undefined || v === null || v === "" ? "—" : fmt(v, 1));

const ICONS = {
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 2 3 6.3 6.9 1-5 4.8 1.2 6.9L12 17.8 5.9 21l1.2-6.9-5-4.8 6.9-1Z"/></svg>',
  trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-7"/></svg>',
  db: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>'
};

/* ==================== SVG 图表工具 ==================== */
function svgEl(tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
  if (text !== undefined) e.textContent = text;
  return e;
}
function add(parent, tag, attrs, text) {
  const e = svgEl(tag, attrs, text);
  parent.appendChild(e);
  return e;
}
function newChart(host, w, h) {
  host.innerHTML = "";
  const svg = svgEl("svg", { viewBox: `0 0 ${w} ${h}`, class: "chart", preserveAspectRatio: "xMidYMid meet" });
  host.appendChild(svg);
  return svg;
}
function legend(host, series) {
  host.insertAdjacentHTML("beforeend", '<div class="legend">' + series.map((s, i) =>
    `<span><i style="background:${s.color || PALETTE[i % PALETTE.length]}"></i>${esc(s.name)}</span>`
  ).join("") + "</div>");
}

function chartBar(host, items, opts = {}) {
  const w = opts.width || 660, h = opts.height || 255;
  const svg = newChart(host, w, h);
  const pad = { l: opts.padL || 42, r: 14, t: 18, b: 42 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const max = opts.max || Math.max(10, ...items.map(i => num(i.value))) * 1.15;
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const y = pad.t + ph - ph * i / ticks;
    add(svg, "line", { x1: pad.l, y1: y, x2: w - pad.r, y2: y, class: "grid-line" });
    add(svg, "text", { x: pad.l - 8, y: y + 3, "text-anchor": "end", class: "axis-label" },
      max >= 10 ? String(Math.round(max * i / ticks)) : fmt(max * i / ticks, 1));
  }
  add(svg, "line", { x1: pad.l, y1: pad.t + ph, x2: w - pad.r, y2: pad.t + ph, class: "axis-line" });
  const slot = pw / Math.max(1, items.length);
  const bw = Math.min(slot * 0.56, opts.barWidth || 64);
  items.forEach((item, i) => {
    const v = num(item.value);
    const bh = Math.max(1, ph * Math.min(1, v / max));
    const x = pad.l + slot * i + (slot - bw) / 2;
    const y = pad.t + ph - bh;
    const rect = add(svg, "rect", { x, y, width: bw, height: bh, rx: 5,
      fill: item.color || PALETTE[i % PALETTE.length], opacity: .93 });
    add(rect, "title", {}, `${item.label}：${item.value}`);
    add(svg, "text", { x: x + bw / 2, y: y - 6, "text-anchor": "middle", class: "value-label" }, fmt(v, 1));
    add(svg, "text", { x: pad.l + slot * i + slot / 2, y: h - 13, "text-anchor": "middle", class: "axis-label" }, item.label);
  });
}

function chartGroupedBar(host, categories, series, opts = {}) {
  const w = opts.width || 780, h = opts.height || 290;
  const svg = newChart(host, w, h);
  const pad = { l: 42, r: 14, t: 18, b: 44 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const max = opts.max || 100, ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const y = pad.t + ph - ph * i / ticks;
    add(svg, "line", { x1: pad.l, y1: y, x2: w - pad.r, y2: y, class: "grid-line" });
    add(svg, "text", { x: pad.l - 8, y: y + 3, "text-anchor": "end", class: "axis-label" }, String(Math.round(max * i / ticks)));
  }
  const slot = pw / Math.max(1, categories.length);
  const bw = Math.min(slot * 0.76 / Math.max(1, series.length), 28);
  categories.forEach((cat, ci) => {
    series.forEach((ser, si) => {
      const v = num(ser.values[ci]);
      const bh = Math.max(1, ph * Math.min(1, v / max));
      const x = pad.l + ci * slot + (slot - bw * series.length) / 2 + si * bw;
      const y = pad.t + ph - bh;
      const rect = add(svg, "rect", { x, y, width: bw - 2, height: bh, rx: 3,
        fill: ser.color || PALETTE[si % PALETTE.length], opacity: .92 });
      add(rect, "title", {}, `${ser.name} · ${cat}：${ser.values[ci]}`);
    });
    add(svg, "text", { x: pad.l + ci * slot + slot / 2, y: h - 14, "text-anchor": "middle", class: "axis-label" }, cat);
  });
  legend(host, series);
}

function chartLine(host, labels, series, opts = {}) {
  const w = opts.width || 700, h = opts.height || 275;
  const svg = newChart(host, w, h);
  const pad = { l: 44, r: 18, t: 18, b: 42 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const all = series.flatMap(s => s.values.map(num));
  let min = opts.min !== undefined ? opts.min : Math.min(...all);
  let max = opts.max !== undefined ? opts.max : Math.max(...all);
  if (max === min) { max = min + 10; min = Math.max(0, min - 10); }
  const span = max - min;
  min = Math.max(opts.floor !== undefined ? opts.floor : 0, min - span * 0.18);
  max = max + span * 0.14;
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const y = pad.t + ph - ph * i / ticks;
    add(svg, "line", { x1: pad.l, y1: y, x2: w - pad.r, y2: y, class: "grid-line" });
    add(svg, "text", { x: pad.l - 8, y: y + 3, "text-anchor": "end", class: "axis-label" }, fmt(min + (max - min) * i / ticks, 0));
  }
  const X = labels.map((_, i) => labels.length === 1 ? pad.l + pw / 2 : pad.l + pw * i / (labels.length - 1));
  X.forEach((x, i) => add(svg, "text", { x, y: h - 13, "text-anchor": "middle", class: "axis-label" }, labels[i]));
  series.forEach((ser, si) => {
    const color = ser.color || PALETTE[si % PALETTE.length];
    const pts = ser.values.map((v, i) => [X[i], pad.t + ph - (num(v) - min) / (max - min) * ph]);
    add(svg, "polyline", { points: pts.map(p => p.join(",")).join(" "), fill: "none",
      stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" });
    pts.forEach((p, i) => {
      const c = add(svg, "circle", { cx: p[0], cy: p[1], r: 4, fill: "#fff", stroke: color, "stroke-width": 2 });
      add(c, "title", {}, `${ser.name} · ${labels[i]}：${ser.values[i]}`);
    });
  });
  if (series.length > 1) legend(host, series);
}

function chartRadar(host, labels, values, opts = {}) {
  const w = opts.width || 430, h = opts.height || 330;
  const svg = newChart(host, w, h);
  const cx = w / 2, cy = h / 2 + 8, R = Math.min(w, h) * 0.35;
  const n = labels.length, angle = (i) => -Math.PI / 2 + i * 2 * Math.PI / n;
  for (let ring = 1; ring <= 5; ring++) {
    const rr = R * ring / 5;
    add(svg, "polygon", {
      points: labels.map((_, i) => `${cx + rr * Math.cos(angle(i))},${cy + rr * Math.sin(angle(i))}`).join(" "),
      fill: "none", stroke: "#e6eaf3", "stroke-width": 1
    });
  }
  labels.forEach((label, i) => {
    const a = angle(i);
    add(svg, "line", { x1: cx, y1: cy, x2: cx + R * Math.cos(a), y2: cy + R * Math.sin(a), stroke: "#e6eaf3" });
    const tx = cx + (R + 20) * Math.cos(a), ty = cy + (R + 18) * Math.sin(a) + 4;
    const cos = Math.cos(a);
    add(svg, "text", { x: tx, y: ty, "text-anchor": cos > .35 ? "start" : cos < -.35 ? "end" : "middle", class: "axis-label" }, label);
  });
  const max = opts.max || 100, color = opts.color || PALETTE[0];
  const pts = values.map((v, i) => {
    const rr = R * Math.max(0, Math.min(1, num(v) / max));
    return [cx + rr * Math.cos(angle(i)), cy + rr * Math.sin(angle(i))];
  });
  add(svg, "polygon", { points: pts.map(p => p.join(",")).join(" "), fill: color,
    "fill-opacity": .18, stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round" });
  pts.forEach((p, i) => {
    const c = add(svg, "circle", { cx: p[0], cy: p[1], r: 3.6, fill: color, stroke: "#fff", "stroke-width": 1.5 });
    add(c, "title", {}, `${labels[i]}：${values[i]}`);
  });
}

function chartDonut(host, items, opts = {}) {
  const w = opts.width || 320, h = opts.height || 230;
  const svg = newChart(host, w, h);
  const cx = w / 2, cy = h / 2 - 4, r = Math.min(w, h) * 0.32, C = 2 * Math.PI * r;
  const total = items.reduce((a, b) => a + num(b.value), 0) || 1;
  add(svg, "circle", { cx, cy, r, fill: "none", stroke: "#eef1f7", "stroke-width": 24 });
  let offset = 0;
  items.forEach((it, i) => {
    const len = C * num(it.value) / total;
    const c = add(svg, "circle", { cx, cy, r, fill: "none",
      stroke: it.color || PALETTE[i % PALETTE.length], "stroke-width": 24,
      "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": -offset,
      transform: `rotate(-90 ${cx} ${cy})` });
    add(c, "title", {}, `${it.label}：${it.value}`);
    offset += len;
  });
  add(svg, "text", { x: cx, y: cy + 2, "text-anchor": "middle", style: "font-size:24px;font-weight:700;fill:#1b2340" }, String(total));
  add(svg, "text", { x: cx, y: cy + 21, "text-anchor": "middle", class: "axis-label" }, opts.centerLabel || "总计");
  legend(host, items);
}

/* ==================== 页面骨架 ==================== */
function pageHead(tag, title, desc) {
  return `<div class="page-head"><span class="page-tag">${esc(tag)}</span><h2>${esc(title)}</h2><p>${esc(desc)}</p></div>`;
}
function kpiCard(cls, label, value, unit, foot, icon) {
  return `<div class="card kpi ${cls}"><div class="label">${esc(label)}</div>
    <div class="value">${value}<small>${esc(unit || "")}</small></div>
    <div class="foot">${esc(foot)}</div><div class="icon">${ICONS[icon] || ICONS.chart}</div></div>`;
}
function card(title, hint, inner, chartId) {
  return `<div class="card"><h3>${esc(title)}</h3>${hint ? `<p class="hint">${esc(hint)}</p>` : ""}
    ${chartId ? `<div class="chart" id="${chartId}"></div>` : inner}</div>`;
}
function barCell(value, max, color) {
  const pct = Math.max(0, Math.min(100, num(value) / (max || 100) * 100));
  return `<div class="bar-cell"><div class="bar-track"><div class="bar-fill" style="width:${pct}%;${color ? `background:${color}` : ""}"></div></div><b>${fmt(value, 1)}</b></div>`;
}
function delta(value) {
  const v = num(value);
  return `${v >= 0 ? '<span class="delta-up">+' : '<span class="delta-down">'}${fmt(v, 1)}</span>`;
}
function toast(text) {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:24px;bottom:24px;z-index:99;background:#1b2340;color:#fff;padding:12px 18px;border-radius:10px;font-size:12.5px;box-shadow:0 10px 30px rgba(0,0,0,.2)";
  box.textContent = text;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

/* ==================== 模块 1：数据总览 ==================== */
function renderOverview() {
  const a = S.analysis, k = a.overview.kpi, s = a.subject.detail;
  const maxAvg = s.reduce((p, c) => num(c.average) > num(p.average) ? c : p, s[0]);
  const minAvg = s.reduce((p, c) => num(c.average) < num(p.average) ? c : p, s[0]);
  $("view").innerHTML = pageHead("01 / OVERVIEW", "数据总览", "从全局视角掌握成绩分布、学科表现与考试整体走势") + `
    <div class="grid g4">
      ${kpiCard("brand", "学生总数", k.studentCount, "人", `${k.classCount} 个班级 · ${k.examCount} 次考试`, "users")}
      ${kpiCard("blue", "总体平均分", fmt(k.overallAverage, 2), "分", `中位数 ${fmt(k.median, 1)} 分`, "chart")}
      ${kpiCard("green", "总体及格率", fmt(k.passRate, 1), "%", `共 ${k.recordCount} 条成绩记录`, "check")}
      ${kpiCard("amber", "优秀率", fmt(k.excellentRate, 1), "%", "成绩 ≥ 85 分占比", "star")}
    </div>
    <div class="grid g-21 mt">
      ${card("成绩分布直方图", "按分数段统计全部成绩记录，直观呈现分布形态", "", "cHist")}
      <div class="card"><h3>核心指标摘要</h3><p class="hint">统计口径为全部考试与全部学科</p>
        <div class="mini-stat"><span>最近一次考试均分</span><b>${fmt(k.latestAverage, 2)} 分</b></div>
        <div class="mini-stat"><span>标准差</span><b>${fmt(k.stdDev, 2)} 分</b></div>
        <div class="mini-stat"><span>最高学科均分</span><b>${esc(maxAvg.subject)} ${fmt(maxAvg.average, 1)}</b></div>
        <div class="mini-stat"><span>最低学科均分</span><b>${esc(minAvg.subject)} ${fmt(minAvg.average, 1)}</b></div>
        <div class="mini-stat"><span>成绩记录总数</span><b>${k.recordCount} 条</b></div>
        <div class="mini-stat"><span>数据更新时间</span><b>${esc(a.generatedAt)}</b></div>
      </div>
    </div>
    <div class="grid g2 mt">
      ${card("各学科平均分", "全部考试的平均分与及格率对比", "", "cSubAvg")}
      ${card("历次考试均分趋势", "整体水平随考试时间的变化", "", "cTermLine")}
    </div>`;

  chartBar($("cHist"), a.overview.histogram.map(x => ({ label: x.label, value: x.count })),
    { height: 255, max: Math.max(...a.overview.histogram.map(x => x.count)) * 1.18,
      padL: 48, barWidth: 62, color: "#6366f1" });
  chartBar($("cSubAvg"), a.overview.subjectAverage.map(x => ({ label: x.subject, value: x.average })),
    { max: 100, height: 265 });
  chartLine($("cTermLine"), a.overview.termAverage.map(x => x.term),
    [{ name: "平均分", values: a.overview.termAverage.map(x => x.average), color: PALETTE[0] },
     { name: "及格率(%)", values: a.overview.termAverage.map(x => x.passRate), color: PALETTE[2] }],
    { max: 100, height: 265 });
}

/* ==================== 模块 2：学科分析 ==================== */
function renderSubject() {
  const a = S.analysis, d = a.subject.detail;
  const best = d.reduce((p, c) => num(c.average) > num(p.average) ? c : p, d[0]);
  const hard = a.subject.difficulty.reduce((p, c) => num(c.index) > num(p.index) ? c : p, a.subject.difficulty[0]);
  const stable = d.reduce((p, c) => num(c.stdDev) < num(p.stdDev) ? c : p, d[0]);
  const avgPass = num(d.reduce((sum, x) => sum + num(x.passRate), 0)) / d.length;

  const rows = d.map(x => `<tr>
    <td class="name-cell">${esc(x.subject)}</td>
    <td class="num">${fmt(x.average, 2)}</td>
    <td class="num">${fmt(x.median, 2)}</td>
    <td class="num">${fmt(x.stdDev, 2)}</td>
    <td class="num">${fmt(x.min, 1)} ~ ${fmt(x.max, 1)}</td>
    <td>${barCell(x.passRate, 100)}</td>
    <td>${barCell(x.excellentRate, 100, "#0d9488")}</td>
    <td class="num">${x.q1} / ${x.q3}</td>
  </tr>`).join("");

  $("view").innerHTML = pageHead("02 / SUBJECT", "学科分析", "逐科拆解成绩水平、离散程度、及格与优秀表现") + `
    <div class="grid g4">
      ${kpiCard("brand", "均分最高学科", esc(best.subject), "", fmt(best.average, 2) + " 分", "star")}
      ${kpiCard("amber", "难度指数最高", esc(hard.subject), "", "指数 " + fmt(hard.index, 1), "book")}
      ${kpiCard("green", "平均及格率", fmt(avgPass, 1), "%", "全部学科平均", "check")}
      ${kpiCard("cyan", "成绩最稳定", esc(stable.subject), "", "标准差 " + fmt(stable.stdDev, 2), "chart")}
    </div>
    <div class="card mt"><h3>学科统计明细</h3><p class="hint">四分位数 Q1 / Q3 反映成绩分布的集中区间</p>
      <div class="table-wrap"><table><thead><tr><th>学科</th><th class="num">平均分</th><th class="num">中位数</th>
      <th class="num">标准差</th><th class="num">最低~最高</th><th>及格率</th><th>优秀率</th><th class="num">Q1 / Q3</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    </div>
    <div class="grid g2 mt">
      ${card("最近一次考试学科表现", "六大学科均分雷达图", "", "cRadar")}
      ${card("学科难度指数", "指数越高代表整体得分越低、分化越大", "", "cDifficulty")}
    </div>
    <div class="grid g2 mt">
      ${card("各学科及格率", "以 60 分为及格线", "", "cSubPass")}
      ${card("各学科历次考试走势", "观察学科水平的长期变化", "", "cSubTrend")}
    </div>`;

  chartRadar($("cRadar"), a.subject.latestSubjectAverage.map(x => x.subject),
    a.subject.latestSubjectAverage.map(x => x.average), { color: PALETTE[0] });
  chartBar($("cDifficulty"), a.subject.difficulty.map(x => ({ label: x.subject, value: x.index })),
    { max: 100, height: 270, color: "#d97706" });
  chartBar($("cSubPass"), d.map(x => ({ label: x.subject, value: x.passRate })),
    { max: 100, height: 270, color: "#0d9488" });
  chartLine($("cSubTrend"), a.trends.termSummary.map(x => x.term),
    a.trends.subjectTrend.map((x, i) => ({ name: x.subject, values: a.trends.termSummary.map(t => x[t.term]), color: PALETTE[i % PALETTE.length] })),
    { max: 100, height: 290 });
}

/* ==================== 模块 3：学生画像 ==================== */
function renderStudents() {
  const rows = S.analysis.students.rows;
  $("view").innerHTML = pageHead("03 / STUDENTS", "学生画像", "按考试成绩对学生排名，点击任意行查看个人学习画像") + `
    <div class="card"><h3>学生成绩排名</h3><p class="hint">默认依据最近一次考试平均分排序，可切换排序字段</p>
      <div class="controls">
        <input class="search" id="stuSearch" placeholder="搜索姓名或班级…" value="${esc(S.query)}">
        <select class="ctrl" id="stuSort">
          <option value="average" ${S.sortKey === "average" ? "selected" : ""}>按最近均分</option>
          <option value="total" ${S.sortKey === "total" ? "selected" : ""}>按总分</option>
          <option value="overallAverage" ${S.sortKey === "overallAverage" ? "selected" : ""}>按综合均分</option>
          <option value="improvement" ${S.sortKey === "improvement" ? "selected" : ""}>按进步幅度</option>
          <option value="name" ${S.sortKey === "name" ? "selected" : ""}>按姓名</option>
        </select>
        <button class="btn ghost" id="stuDir">${S.sortDir === "desc" ? "降序 ↓" : "升序 ↑"}</button>
        <span class="count-note" id="stuCount"></span>
      </div>
      <div class="table-wrap"><table><thead><tr><th>排名</th><th>姓名</th><th>班级</th><th>性别</th>
        <th class="num">总分</th><th class="num">最近均分</th><th class="num">综合均分</th>
        <th class="num">进步幅度</th><th class="num">及格科目</th><th>详情</th></tr></thead>
        <tbody id="stuRows"></tbody></table></div>
    </div>`;
  updateStudentTable();
  $("stuSearch").addEventListener("input", (e) => { S.query = e.target.value.trim().toLowerCase(); updateStudentTable(); });
  $("stuSort").addEventListener("change", (e) => { S.sortKey = e.target.value; updateStudentTable(); });
  $("stuDir").addEventListener("click", () => { S.sortDir = S.sortDir === "desc" ? "asc" : "desc"; renderStudents(); });
}

function updateStudentTable() {
  let rows = S.analysis.students.rows.filter(r =>
    !S.query || r.name.toLowerCase().includes(S.query) || r.class.toLowerCase().includes(S.query));
  rows = rows.slice().sort((a, b) => {
    let av = a[S.sortKey], bv = b[S.sortKey];
    if (S.sortKey === "name") return S.sortDir === "desc" ? String(bv).localeCompare(String(av), "zh") : String(av).localeCompare(String(bv), "zh");
    return S.sortDir === "desc" ? num(bv) - num(av) : num(av) - num(bv);
  });
  $("stuCount").textContent = `显示 ${rows.length} / ${S.analysis.students.rows.length} 名学生`;
  $("stuRows").innerHTML = rows.length ? rows.map(r => {
    const rankCls = r.rank === 1 ? "top1" : r.rank === 2 ? "top2" : r.rank === 3 ? "top3" : "";
    const passTag = r.passCount >= 6 ? "good" : r.passCount >= 4 ? "" : "warn";
    return `<tr class="clickable" data-id="${esc(r.id)}">
      <td><span class="rank-pill ${rankCls}">${r.rank}</span></td>
      <td class="name-cell">${esc(r.name)}</td><td><span class="tag">${esc(r.class)}</span></td>
      <td>${esc(r.gender)}</td><td class="num">${fmt(r.total, 1)}</td>
      <td class="num"><b>${fmt(r.average, 2)}</b></td><td class="num">${fmt(r.overallAverage, 2)}</td>
      <td class="num">${delta(r.improvement)}</td>
      <td class="num"><span class="tag ${passTag}">${r.passCount}/${Object.keys(r.scores).length}</span></td>
      <td><button class="btn ghost" style="padding:4px 9px;font-size:11px" data-id="${esc(r.id)}">查看</button></td>
    </tr>`;
  }).join("") : '<tr><td colspan="10" class="empty">没有匹配的学生</td></tr>';

  $("stuRows").querySelectorAll("tr[data-id]").forEach(tr => {
    tr.addEventListener("click", () => showStudentModal(tr.dataset.id));
  });
}

function showStudentModal(id) {
  const row = S.analysis.students.rows.find(r => r.id === id);
  if (!row) return;
  const subjects = Object.keys(row.scores);
  const termLabels = S.analysis.trends.termSummary.map(t => t.term);
  const mask = document.createElement("div");
  mask.className = "modal-mask";
  mask.innerHTML = `<div class="modal">
    <div class="modal-head"><div><h3>${esc(row.name)} 的学习画像</h3>
      <p>${esc(row.class)} · 学号 ${esc(row.id)} · 当前排名 ${row.rank}/${S.analysis.students.rows.length}</p></div>
      <button class="modal-close" id="mClose">×</button></div>
    <div class="modal-body">
      <div class="grid g4">
        <div class="mini-stat"><span>最近总分</span><b>${fmt(row.total, 1)}</b></div>
        <div class="mini-stat"><span>最近均分</span><b>${fmt(row.average, 2)}</b></div>
        <div class="mini-stat"><span>综合均分</span><b>${fmt(row.overallAverage, 2)}</b></div>
        <div class="mini-stat"><span>进步幅度</span><b>${delta(row.improvement)}</b></div>
      </div>
      <div class="grid g2 mt">
        <div class="card"><h3>最近考试学科雷达</h3><div class="chart" id="mRadar"></div></div>
        <div class="card"><h3>历次考试均分走势</h3><div class="chart" id="mLine"></div></div>
      </div>
      <div class="card mt"><h3>最近考试各科成绩</h3>
        <div class="table-wrap"><table><thead><tr><th>学科</th><th class="num">分数</th><th>水平</th></tr></thead><tbody>
        ${subjects.map(sub => `<tr><td class="name-cell">${esc(sub)}</td><td class="num">${scoreText(row.scores[sub])}</td>
          <td>${barCell(num(row.scores[sub]), 100)}</td></tr>`).join("")}
        </tbody></table></div></div>
    </div></div>`;
  document.body.appendChild(mask);
  mask.addEventListener("click", (e) => { if (e.target === mask) mask.remove(); });
  $("mClose").addEventListener("click", () => mask.remove());
  chartRadar($("mRadar"), subjects, subjects.map(s => row.scores[s]), { color: PALETTE[1] });
  chartLine($("mLine"), termLabels, [{ name: "均分", values: termLabels.map(t => {
    const trow = S.analysis.trends.studentCurves.find(c => c.name === row.name);
    return trow ? trow.values[termLabels.indexOf(t)] : 0;
  }), color: PALETTE[4] }], { max: 100, height: 245 });
}

/* ==================== 模块 4：班级对比 ==================== */
function renderClasses() {
  const a = S.analysis, cs = a.classes.classes;
  const best = cs.reduce((p, c) => num(c.average) > num(p.average) ? c : p, cs[0]);
  $("view").innerHTML = pageHead("04 / CLASSES", "班级对比", "横向比较各班整体水平、学科优势与进步趋势") + `
    <div class="grid g3">
      ${cs.map((c, i) => kpiCard(["brand", "blue", "green"][i % 3], c.name, fmt(c.average, 2), "分",
        `${c.studentCount} 人 · 及格率 ${fmt(c.passRate, 1)}%`, "users")).join("")}
    </div>
    <div class="card mt"><h3>班级学科均分对比</h3><p class="hint">各班级在最近一次考试中的六科平均分对比</p>
      <div class="chart" id="cClassSub"></div></div>
    <div class="card mt"><h3>班级历次考试走势</h3><p class="hint">整体平均分随时间的变化情况</p>
      <div class="chart" id="cClassTrend"></div></div>
    <div class="card mt"><h3>班级综合指标</h3>
      <div class="table-wrap"><table><thead><tr><th>班级</th><th class="num">人数</th><th class="num">平均分</th>
        <th>及格率</th><th>优秀率</th><th class="num">标准差</th><th>相对整体</th></tr></thead><tbody>
      ${cs.map(c => `<tr><td class="name-cell">${esc(c.name)}</td><td class="num">${c.studentCount}</td>
        <td class="num"><b>${fmt(c.average, 2)}</b></td><td>${barCell(c.passRate, 100)}</td>
        <td>${barCell(c.excellentRate, 100, "#0d9488")}</td><td class="num">${fmt(c.stdDev, 2)}</td>
        <td>${c.name === best.name ? '<span class="tag good">表现最佳</span>' : '<span class="tag">—</span>'}</td></tr>`).join("")}
      </tbody></table></div></div>`;

  chartGroupedBar($("cClassSub"), cs[0].subjectAverages.map(s => s.subject),
    cs.map((c, i) => ({ name: c.name, values: c.subjectAverages.map(s => s.average), color: PALETTE[i % PALETTE.length] })),
    { max: 100, height: 300 });
  chartLine($("cClassTrend"), a.classes.termTrend.map(t => t.term),
    cs.map((c, i) => ({ name: c.name, values: a.classes.termTrend.map(t => t[c.name]), color: PALETTE[i % PALETTE.length] })),
    { max: 100, height: 275 });
}

/* ==================== 模块 5：排名评优 ==================== */
function renderRanking() {
  const a = S.analysis, r = a.ranking, top = r.topStudents.slice(0, 3);
  const order = [1, 0, 2];
  $("view").innerHTML = pageHead("05 / RANKING", "排名与评优", "表彰优秀学生、进步之星与单科状元，生成奖学金建议名单") + `
    <div class="card"><h3>综合排名前三甲</h3><p class="hint">依据${esc(r.latestTerm)}平均分排序</p>
      <div class="podium">${order.map(idx => {
        const t = top[idx]; if (!t) return "";
        const cls = ["second", "first", "third"][idx];
        return `<div class="podium-item ${cls}"><div class="pname">${esc(t.name)}</div>
          <div class="pscore">${fmt(t.average, 1)}</div><div class="psub">${esc(t.class)} · 第 ${t.rank} 名</div></div>`;
      }).join("")}</div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><h3>总分排名前 10</h3>
        <div class="table-wrap"><table><thead><tr><th>名次</th><th>姓名</th><th>班级</th><th class="num">均分</th><th class="num">总分</th></tr></thead><tbody>
        ${r.topStudents.map(t => `<tr><td><span class="rank-pill ${t.rank <= 3 ? "top" + t.rank : ""}">${t.rank}</span></td>
          <td class="name-cell">${esc(t.name)}</td><td>${esc(t.class)}</td><td class="num"><b>${fmt(t.average, 2)}</b></td><td class="num">${fmt(t.total, 1)}</td></tr>`).join("")}
        </tbody></table></div></div>
      <div class="card"><h3>进步之星 TOP 5</h3><p class="hint">末次考试均分相对首次考试的提升</p>
        <div class="table-wrap"><table><thead><tr><th>姓名</th><th>班级</th><th class="num">首次</th><th class="num">末次</th><th class="num">提升</th></tr></thead><tbody>
        ${r.improving.map(t => `<tr><td class="name-cell">${esc(t.name)}</td><td>${esc(t.class)}</td>
          <td class="num">${fmt(num(t.average) - num(t.improvement), 1)}</td><td class="num">${fmt(t.average, 1)}</td>
          <td class="num">${delta(t.improvement)}</td></tr>`).join("")}
        </tbody></table></div></div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><h3>单科状元</h3><p class="hint">最近一次考试各学科最高分获得者</p>
        <div class="chip-list">${r.champions.map(c => `<div class="chip"><div class="c-sub">${esc(c.subject)}</div>
          <div class="c-name">${esc(c.name)}</div><div class="c-score">${fmt(c.score, 1)}</div></div>`).join("")}</div>
      </div>
      <div class="card"><h3>成绩等级分布</h3><p class="hint">按最近一次考试均分划分</p>
        <div class="chart" id="cGrade"></div>
        <div class="mini-stat"><span>奖学金建议名额</span><b>${r.scholarshipCount} 人（前 10%）</b></div>
      </div>
    </div>
    <div class="card mt"><h3>奖学金建议名单</h3><p class="hint">综合排名前 ${r.scholarshipCount} 名学生</p>
      <div class="table-wrap"><table><thead><tr><th>名次</th><th>姓名</th><th>班级</th><th class="num">均分</th><th class="num">总分</th><th>建议</th></tr></thead><tbody>
      ${r.scholarships.map(t => `<tr><td><span class="rank-pill ${t.rank <= 3 ? "top" + t.rank : ""}">${t.rank}</span></td>
        <td class="name-cell">${esc(t.name)}</td><td>${esc(t.class)}</td><td class="num">${fmt(t.average, 2)}</td>
        <td class="num">${fmt(t.total, 1)}</td><td><span class="tag good">一等奖学金候选</span></td></tr>`).join("")}
      </tbody></table></div></div>`;

  chartDonut($("cGrade"), r.gradeLevels.map((g, i) => ({ label: g.label, value: g.count,
    color: ["#0d9488", "#2563eb", "#d97706", "#dc2626"][i] })), { centerLabel: "学生人数" });
}

/* ==================== 模块 6：趋势分析 ==================== */
function renderTrends() {
  const a = S.analysis, t = a.trends, first = t.termSummary[0], last = t.termSummary[t.termSummary.length - 1];
  $("view").innerHTML = pageHead("06 / TRENDS", "趋势分析", "追踪历次考试的整体走势、学科变化与学生个体成长轨迹") + `
    <div class="grid g4">
      ${kpiCard("brand", "首次考试均分", fmt(first.average, 2), "分", esc(first.term), "chart")}
      ${kpiCard("blue", "末次考试均分", fmt(last.average, 2), "分", esc(last.term), "trend")}
      ${kpiCard("green", "均分提升", delta(num(last.average) - num(first.average)), "分", "末次相对首次", "star")}
      ${kpiCard("amber", "及格率提升", delta(num(last.passRate) - num(first.passRate)), "%", "末次相对首次", "check")}
    </div>
    <div class="card mt"><h3>整体平均分走势</h3><p class="hint">全体学生全部学科的平均分变化</p>
      <div class="chart" id="cOverallTrend"></div></div>
    <div class="grid g2 mt">
      ${card("及格率与优秀率走势", "两条比例指标随考试次数的变化", "", "cRateTrend")}
      ${card("各学科历次考试均分", "对比六大学科的成长曲线", "", "cSubjectTrend")}
    </div>
    <div class="grid g2 mt">
      ${card("学生个体走势样本", "随机抽取前 6 名学生的均分曲线", "", "cStudentCurves")}
      <div class="card"><h3>每次考试小结</h3>
        <div class="table-wrap"><table><thead><tr><th>考试</th><th class="num">平均分</th><th>及格率</th><th>优秀率</th><th class="num">标准差</th></tr></thead><tbody>
        ${t.termSummary.map(x => `<tr><td class="name-cell">${esc(x.term)}</td><td class="num"><b>${fmt(x.average, 2)}</b></td>
          <td>${barCell(x.passRate, 100)}</td><td>${barCell(x.excellentRate, 100, "#0d9488")}</td>
          <td class="num">${fmt(x.stdDev, 2)}</td></tr>`).join("")}
        </tbody></table></div></div>
    </div>`;

  const labels = t.termSummary.map(x => x.term);
  chartLine($("cOverallTrend"), labels, [{ name: "总体平均分", values: t.termSummary.map(x => x.average), color: PALETTE[0] }],
    { max: 100, height: 260 });
  chartLine($("cRateTrend"), labels, [
    { name: "及格率", values: t.termSummary.map(x => x.passRate), color: PALETTE[2] },
    { name: "优秀率", values: t.termSummary.map(x => x.excellentRate), color: PALETTE[5] }
  ], { max: 100, height: 275 });
  chartLine($("cSubjectTrend"), labels, t.subjectTrend.map((x, i) => ({
    name: x.subject, values: labels.map(l => x[l]), color: PALETTE[i % PALETTE.length]
  })), { max: 100, height: 275 });
  chartLine($("cStudentCurves"), labels, t.studentCurves.slice(0, 6).map((x, i) => ({
    name: x.name, values: x.values, color: PALETTE[i % PALETTE.length]
  })), { max: 100, height: 275 });
}

/* ==================== 模块 7：数据管理 ==================== */
function renderData() {
  const a = S.analysis, d = a.data;
  const sampleCsv = "姓名,班级,性别,考试,科目,分数\n张三,高三(1)班,男,期末考试,语文,88\n张三,高三(1)班,男,期末考试,数学,92\n李四,高三(2)班,女,期末考试,语文,81";
  $("view").innerHTML = pageHead("07 / DATA", "数据管理", "导入自有成绩数据、导出当前数据，并预览最近一次考试记录") + `
    <div class="grid g2">
      <div class="card"><h3>当前数据集</h3><p class="hint">系统将基于此数据集实时计算全部分析模块</p>
        <div class="mini-stat"><span>数据来源</span><b style="max-width:220px;text-align:right">${esc(d.source)}</b></div>
        <div class="mini-stat"><span>学生 / 班级</span><b>${d.studentCount} 人 / ${d.classes.length} 个</b></div>
        <div class="mini-stat"><span>成绩记录</span><b>${d.recordCount} 条</b></div>
        <div class="mini-stat"><span>学科</span><b>${d.subjects.map(esc).join("、")}</b></div>
        <div class="mini-stat"><span>考试批次</span><b>${d.terms.map(esc).join("、")}</b></div>
        <div class="mini-stat"><span>生成时间</span><b>${esc(a.generatedAt)}</b></div>
      </div>
      <div class="card"><h3>导入格式说明</h3><p class="hint">支持长表 CSV 与完整 JSON 两种格式</p>
        <div class="format-note">
          <b>长表 CSV（推荐）</b>：每行一条成绩记录，表头固定为<br>
          <code>姓名,班级,性别,考试,科目,分数</code><br>
          <b>宽表 CSV</b>：<code>姓名,班级,语文,数学,英语…</code>（记为最近一次考试）<br>
          <b>JSON</b>：包含 <code>terms</code>、<code>subjects</code>、<code>students[].scores</code> 的完整结构，可用下方「导出 JSON」获得模板。<br>
          分数自动保留两位小数，空值将被忽略。
        </div>
      </div>
    </div>
    <div class="card mt"><h3>导入数据</h3><p class="hint">选择格式后粘贴内容或上传文件，导入将立即覆盖当前数据集</p>
      <div class="tabs"><button class="active" data-tab="csv">CSV 导入</button><button data-tab="json">JSON 导入</button></div>
      <div id="csvPane">
        <div class="drop-zone">上传 .csv / .txt 文件（内容将填入下方文本框）
          <input type="file" id="csvFile" accept=".csv,.txt">
        </div>
        <textarea class="csv-box" id="csvInput" spellcheck="false" placeholder="${esc(sampleCsv)}"></textarea>
      </div>
      <div id="jsonPane" style="display:none">
        <div class="drop-zone">上传 .json 文件
          <input type="file" id="jsonFile" accept=".json,.txt">
        </div>
        <textarea class="csv-box" id="jsonInput" spellcheck="false" placeholder='{"terms":["期末考试"],"subjects":["语文","数学"],"students":[{"name":"张三","class":"高三(1)班","scores":{"期末考试":{"语文":88,"数学":92}}}]}'></textarea>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <button class="btn primary" id="btnImport">导入并分析</button>
        <button class="btn" id="btnFillSample">填入示例 CSV</button>
        <button class="btn" id="btnExportCsv">导出 CSV</button>
        <button class="btn" id="btnExportJson">导出 JSON</button>
      </div>
      <div class="msg" id="uploadMsg"></div>
    </div>
    <div class="card mt"><h3>数据预览</h3><p class="hint">最近一次考试的前 12 名学生记录</p>
      <div class="table-wrap"><table><thead><tr><th>学号</th><th>姓名</th><th>班级</th><th>性别</th>
        ${d.subjects.map(s => `<th class="num">${esc(s)}</th>`).join("")}</tr></thead><tbody>
      ${d.preview.map(p => `<tr><td>${esc(p.id)}</td><td class="name-cell">${esc(p.name)}</td>
        <td>${esc(p.class)}</td><td>${esc(p.gender)}</td>
        ${d.subjects.map(s => `<td class="num">${scoreText(p.scores[s])}</td>`).join("")}</tr>`).join("")}
      </tbody></table></div></div>`;

  $("view").querySelectorAll(".tabs button").forEach(btn => btn.addEventListener("click", () => {
    S.uploadTab = btn.dataset.tab;
    $("view").querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b === btn));
    $("csvPane").style.display = S.uploadTab === "csv" ? "" : "none";
    $("jsonPane").style.display = S.uploadTab === "json" ? "" : "none";
  }));
  $("csvFile").addEventListener("change", (e) => readFile(e, "csvInput"));
  $("jsonFile").addEventListener("change", (e) => readFile(e, "jsonInput"));
  $("btnFillSample").addEventListener("click", () => { $("csvInput").value = sampleCsv; setTab("csv"); toast("已填入示例 CSV"); });
  $("btnImport").addEventListener("click", importData);
  $("btnExportCsv").addEventListener("click", exportCsv);
  $("btnExportJson").addEventListener("click", exportJson);
}

function setTab(tab) {
  S.uploadTab = tab;
  $("view").querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  $("csvPane").style.display = tab === "csv" ? "" : "none";
  $("jsonPane").style.display = tab === "json" ? "" : "none";
}
function readFile(event, targetId) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { $(targetId).value = String(reader.result || ""); toast("已读取文件：" + file.name); };
  reader.readAsText(file, "UTF-8");
}
function uploadMessage(text, ok) {
  const box = $("uploadMsg");
  if (!box) return;
  box.className = "msg " + (ok ? "ok" : "err");
  box.textContent = text;
}
async function importData() {
  let payload;
  if (S.uploadTab === "csv") {
    const text = $("csvInput").value.trim();
    if (!text) { uploadMessage("请先粘贴或上传 CSV 内容", false); return; }
    payload = { csv: text };
  } else {
    const text = $("jsonInput").value.trim();
    if (!text) { uploadMessage("请先粘贴或上传 JSON 内容", false); return; }
    try { payload = { data: JSON.parse(text) }; }
    catch (e) { uploadMessage("JSON 解析失败：" + e.message, false); return; }
  }
  try {
    const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok || data.error) { uploadMessage(data.error || "导入失败", false); return; }
    uploadMessage(data.message, true);
    toast(data.message);
    await loadAnalysis();
  } catch (e) { uploadMessage("网络错误：" + e.message, false); }
}
function download(name, content, type) {
  const blob = new Blob([content], { type: type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click();
  a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCsv() {
  const raw = S.analysis.raw;
  const lines = ["姓名,班级,性别,考试,科目,分数"];
  raw.students.forEach(st => raw.terms.forEach(t => raw.subjects.forEach(sub => {
    const v = st.scores[t] && st.scores[t][sub];
    if (v !== undefined && v !== null) lines.push([st.name, st.class, st.gender, t, sub, v].join(","));
  })));
  download("学生成绩数据.csv", "\ufeff" + lines.join("\n"), "text/csv;charset=utf-8");
  toast("CSV 已导出");
}
function exportJson() {
  download("学生成绩数据.json", JSON.stringify(S.analysis.raw, null, 2), "application/json");
  toast("JSON 已导出");
}

/* ==================== 路由与启动 ==================== */
const RENDERERS = {
  overview: renderOverview, subject: renderSubject, students: renderStudents,
  classes: renderClasses, ranking: renderRanking, trends: renderTrends, data: renderData
};
function render() {
  if (!S.analysis) return;
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.module === S.module));
  $("sourceBadge").textContent = "数据来源：" + S.analysis.data.source;
  RENDERERS[S.module]();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
async function loadAnalysis() {
  try {
    const res = await fetch("/api/analysis");
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    S.analysis = data;
    render();
  } catch (e) {
    $("view").innerHTML = `<div class="loading">数据加载失败：${esc(e.message)}<br><br>
      <button class="btn" onclick="location.reload()">重新加载</button></div>`;
  }
}
function init() {
  const hash = location.hash.replace("#", "");
  if (RENDERERS[hash]) S.module = hash;
  document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => {
    location.hash = b.dataset.module;
  }));
  window.addEventListener("hashchange", () => {
    const next = location.hash.replace("#", "");
    if (RENDERERS[next]) { S.module = next; render(); }
  });
  $("btnGoUpload").addEventListener("click", () => { location.hash = "data"; });
  $("btnReset").addEventListener("click", async () => {
    if (!confirm("确定恢复内置示例数据？当前导入的数据将被覆盖。")) return;
    await fetch("/api/reset", { method: "POST" });
    toast("已恢复内置示例数据");
    await loadAnalysis();
  });
  loadAnalysis();
}
init();

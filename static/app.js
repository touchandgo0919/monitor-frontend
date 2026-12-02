const grid = document.querySelector("#grid"),
  empty = document.querySelector("#empty");
let nodes = [],
  visibleMapNodes = [],
  status = "all",
  view = "map",
  selectedNodeId = null,
  lastTime = 0,
  authenticated = false,
  loginPopup = null;
const el = (id) => document.getElementById(id);
const fmtBytes = (n, unit = "B") => {
  if (n == null || !Number.isFinite(+n)) return "—";
  let x = +n,
    i = 0;
  while (x >= 1024 && i < 4) {
    x /= 1024;
    i++;
  }
  return `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(1)} ${["", "K", "M", "G", "T"][i]}${unit}`;
};
const uptime = (s) => {
  if (s == null) return "—";
  let d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600),
    m = Math.floor((s % 3600) / 60);
  return d ? `${d} 天 ${h} 小时` : h ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
};
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function metric(label, pct, detail, online) {
  let v = online ? Math.max(0, Math.min(100, Number(pct) || 0)) : 0,
    c = v >= 90 ? "red" : v >= 70 ? "orange" : "";
  return `<div class="metric"><div class="metric-label"><span>${label}${detail ? " · " + esc(detail) : ""}</span><strong class="${c}">${online ? v.toFixed(1) + "%" : "—"}</strong></div><progress class="bar ${c}" max="100" value="${v}" aria-label="${label} ${v.toFixed(1)}%"></progress></div>`;
}
function card(n) {
  let on = n.online,
    sub = on ? `${esc(n.os)} · ${esc(n.arch)}` : "等待节点上报";
  return `<article class="card ${on ? "" : "offline-card"}"><div class="card-head"><div class="flag">${esc(n.regionCode)}</div><div class="identity"><h2>${esc(n.name)}</h2><p>${sub}</p></div><span class="badge ${on ? "" : "offline"}">${on ? "在线" : "离线"}</span></div>${metric("CPU", n.cpu, on ? n.cores + " 核" : "", on)}${metric("内存", n.memory, on ? fmtBytes(n.memoryTotal) : "", on)}${metric("磁盘", n.disk, on ? fmtBytes(n.diskTotal) : "", on)}<div class="network"><div><small><span class="arrow">↑</span>上传速率</small><b>${on ? fmtBytes(n.upload) + "/s" : "—"}</b></div><div><small><span class="arrow">↓</span>下载速率</small><b>${on ? fmtBytes(n.download) + "/s" : "—"}</b></div></div><div class="card-foot"><span>${on ? "运行 " + uptime(n.uptime) : n.lastSeen ? "最后上报 " + new Date(n.lastSeen * 1000).toLocaleString("zh-CN") : "尚未上报"}</span><button class="task-open" data-node="${esc(n.id)}" aria-label="查看 ${esc(n.name)} 的定时任务">定时任务 <span aria-hidden="true">↗</span></button></div></article>`;
}
const mapCities = {
  北京: { x: 823, y: 139, labelX: 793, labelY: 107 },
  大阪: { x: 876, y: 154, labelX: 883, labelY: 194 },
  洛杉矶: { x: 172, y: 155, labelX: 115, labelY: 192 },
};
const mapPoints = {
  "yrs-prod": { ...mapCities.北京, city: "北京" },
  "yrs-sandbox": { ...mapCities.北京, city: "北京" },
  "oracle-amd-1": { ...mapCities.大阪, city: "大阪" },
  "oracle-amd-2": { ...mapCities.大阪, city: "大阪" },
  bandwagon: { ...mapCities.洛杉矶, city: "洛杉矶" },
};
function nodeTone(n) {
  if (!n.online) return "offline";
  let peak = Math.max(
    Number(n.cpu) || 0,
    Number(n.memory) || 0,
    Number(n.disk) || 0,
  );
  return peak >= 90 ? "high" : peak >= 70 ? "elevated" : "healthy";
}
function mapCluster(city, cityNodes) {
  let p = mapCities[city],
    selected = cityNodes.find((n) => n.id === selectedNodeId),
    node = selected || cityNodes[0],
    tone = nodeTone(node),
    count = cityNodes.length;
  return `<g class="map-pin ${tone}${selected ? " selected" : ""}" transform="translate(${p.x} ${p.y})" data-city="${esc(city)}" role="button" tabindex="0" aria-pressed="${!!selected}" aria-label="${esc(city)}，${count} 台服务器，点击切换机器"><circle class="map-pin-halo" r="20"/><circle class="map-pin-ring" r="${count > 1 ? 13 : 10}"/>${count > 1 ? `<text class="map-pin-count" text-anchor="middle" dominant-baseline="central">${count}</text>` : '<circle class="map-pin-core" r="5"/>'}<circle class="map-pin-hit" r="22"/></g>`;
}
function mapLabel(city, cityNodes) {
  const selected = cityNodes.some((n) => n.id === selectedNodeId);
  const usage = (node, key) =>
    node.online && Number.isFinite(Number(node[key]))
      ? `${Number(node[key]).toFixed(1)}%`
      : "—";
  return `<article class="map-label-card${selected ? " selected" : ""}" data-city="${esc(city)}">
    <div class="map-label-head"><strong>${esc(city)}</strong><span>${cityNodes.length} 台 VPS</span></div>
    ${cityNodes
      .map(
        (
          n,
        ) => `<button class="map-label-node${n.id === selectedNodeId ? " selected" : ""}" data-node="${esc(n.id)}" aria-pressed="${n.id === selectedNodeId}">
          <span class="map-label-name"><i class="map-status-dot ${nodeTone(n)}"></i><strong>${esc(n.name)}</strong><em>${n.online ? "在线" : "离线"}</em></span>
          <span class="map-label-specs">${n.online ? `${esc(n.cores)} 核 · ${fmtBytes(n.memoryTotal)} 内存 · ${fmtBytes(n.diskTotal)} 磁盘` : "等待节点上报"}</span>
          <span class="map-label-usage">CPU <b>${usage(n, "cpu")}</b><span>内存 <b>${usage(n, "memory")}</b></span><span>磁盘 <b>${usage(n, "disk")}</b></span></span>
        </button>`,
      )
      .join("")}</article>`;
}
function updateMapConnectors() {
  const canvas = document.querySelector(".map-canvas");
  const overlay = el("mapConnectors");
  const bounds = canvas.getBoundingClientRect();
  overlay.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
  overlay.replaceChildren();
  if (!bounds.width || !bounds.height) return;
  for (const card of el("mapLabels").querySelectorAll(".map-label-card")) {
    if (getComputedStyle(card).display === "none") continue;
    const pin = [...el("mapMarkers").querySelectorAll(".map-pin")].find(
      (item) => item.dataset.city === card.dataset.city,
    );
    if (!pin) continue;
    const marker = pin.getBoundingClientRect();
    const label = card.getBoundingClientRect();
    const x1 = marker.left + marker.width / 2 - bounds.left;
    const y1 = marker.top + marker.height / 2 - bounds.top;
    let x2 = Math.max(
      label.left + 12,
      Math.min(x1 + bounds.left, label.right - 12),
    );
    let y2 = Math.max(
      label.top + 12,
      Math.min(y1 + bounds.top, label.bottom - 12),
    );
    if (x1 + bounds.left >= label.left && x1 + bounds.left <= label.right)
      y2 = y1 + bounds.top < label.top ? label.top : label.bottom;
    else if (y1 + bounds.top >= label.top && y1 + bounds.top <= label.bottom)
      x2 = x1 + bounds.left < label.left ? label.left : label.right;
    x2 -= bounds.left;
    y2 -= bounds.top;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M ${x1} ${y1} L ${x2} ${y2}`);
    path.setAttribute(
      "class",
      `map-connector${card.classList.contains("selected") ? " selected" : ""}`,
    );
    overlay.append(path);
  }
}
function mapRow(n) {
  let tone = nodeTone(n),
    p = mapPoints[n.id],
    state = n.online
      ? tone === "high"
        ? "高占用"
        : tone === "elevated"
          ? "偏高"
          : "在线"
      : "离线";
  return `<div class="map-node-row${selectedNodeId === n.id ? " selected" : ""}"><button class="map-node-main" data-node="${esc(n.id)}" aria-pressed="${selectedNodeId === n.id}" aria-label="在地图上选择 ${esc(n.name)}"><span class="map-node-top"><span class="map-node-title"><i class="map-status-dot ${tone}"></i><strong>${esc(n.name)}</strong></span></span><span class="map-node-place">${state} · ${esc(p?.city || n.region)} · ${esc(n.group)}</span><span class="map-node-metrics"><span>CPU <strong>${n.online ? (Number(n.cpu) || 0).toFixed(1) + "%" : "—"}</strong></span><span>内存 <strong>${n.online ? (Number(n.memory) || 0).toFixed(1) + "%" : "—"}</strong></span></span></button><button class="map-task-open task-open" data-node="${esc(n.id)}" aria-label="查看 ${esc(n.name)} 的定时任务">任务 ↗</button></div>`;
}
function renderMap(data) {
  visibleMapNodes = data;
  if (!data.some((n) => n.id === selectedNodeId))
    selectedNodeId = data[0]?.id || null;
  let cities = [
    ...new Set(data.map((n) => mapPoints[n.id]?.city).filter(Boolean)),
  ];
  el("mapCount").textContent =
    `${data.length} 台服务器 · ${cities.length} 个城市`;
  el("mapSideCount").textContent = `${data.length} 台`;
  el("mapMarkers").innerHTML = cities
    .map((name) => {
      let p = mapCities[name],
        cityNodes = data.filter((n) => mapPoints[n.id]?.city === name);
      return `<g class="map-city"><text x="${p.labelX}" y="${p.labelY}">${esc(name)}</text></g>${mapCluster(name, cityNodes)}`;
    })
    .join("");
  el("mapLabels").innerHTML = cities
    .map((name) =>
      mapLabel(
        name,
        data.filter((n) => mapPoints[n.id]?.city === name),
      ),
    )
    .join("");
  requestAnimationFrame(updateMapConnectors);
  el("mapNodeList").innerHTML = data.map(mapRow).join("");
}
function selectMapCity(city) {
  let cityNodes = visibleMapNodes.filter((n) => mapPoints[n.id]?.city === city);
  if (!cityNodes.length) return;
  let index = cityNodes.findIndex((n) => n.id === selectedNodeId);
  selectedNodeId = cityNodes[(index + 1) % cityNodes.length].id;
  render();
}
function render() {
  let query = el("search").value.trim().toLowerCase(),
    group = el("group").value,
    sort = el("sort").value;
  let data = nodes.filter(
    (n) =>
      (status === "all" || (status === "online") === n.online) &&
      (group === "all" || n.group === group) &&
      (!query ||
        [n.name, n.group, n.region, n.os, n.arch, mapPoints[n.id]?.city].some(
          (v) =>
            String(v || "")
              .toLowerCase()
              .includes(query),
        )),
  );
  if (sort === "name") data.sort((a, b) => a.name.localeCompare(b.name, "zh"));
  else if (["cpu", "memory", "disk"].includes(sort))
    data.sort((a, b) => (b[sort] || 0) - (a[sort] || 0));
  el("mapView").hidden = view !== "map" || !data.length;
  grid.hidden = view !== "list" || !data.length;
  if (view === "map") renderMap(data);
  else grid.innerHTML = data.map(card).join("");
  empty.hidden = data.length > 0;
  el("count").textContent = nodes.length;
  el("onlineCount").textContent = nodes.filter((n) => n.online).length;
  el("offlineCount").textContent = nodes.filter((n) => !n.online).length;
}
async function refresh() {
  try {
    let res = await fetch("/api/nodes", { cache: "no-store" });
    if (res.status === 401) {
      authenticated = false;
      nodes = [];
      grid.innerHTML = "";
      document.body.classList.remove("authenticated");
      if (
        sessionStorage.getItem("vps_manual_logout") !== "1" &&
        sessionStorage.getItem("vps_auto_attempt") !== "1"
      ) {
        sessionStorage.setItem("vps_auto_attempt", "1");
        location.replace(
          "https://home.zhaoyouning.com/vps-auth-bridge.html?auto=1",
        );
        return;
      }
      el("loginMessage").textContent = "Home 管理员会话已失效，请重新授权。";
      return;
    }
    if (!res.ok) throw Error("HTTP " + res.status);
    let data = await res.json();
    nodes = data.nodes;
    lastTime = Date.now();
    el("updated").textContent = "最近更新 · 刚刚";
    let groups = [...new Set(nodes.map((n) => n.group))],
      old = el("group").value;
    el("group").innerHTML =
      '<option value="all">所有分组</option>' +
      groups
        .map((g) => `<option value="${esc(g)}">${esc(g)}</option>`)
        .join("");
    el("group").value = groups.includes(old) ? old : "all";
    render();
  } catch (e) {
    el("updated").textContent = "更新失败 · " + e.message;
  }
}
document.querySelectorAll(".tabs button").forEach((b) =>
  b.addEventListener("click", () => {
    status = b.dataset.status;
    document
      .querySelectorAll(".tabs button")
      .forEach((x) => x.classList.toggle("active", x === b));
    render();
  }),
);
["search", "group", "sort"].forEach((id) =>
  el(id).addEventListener(id === "search" ? "input" : "change", render),
);
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    e.preventDefault();
    el("search").focus();
  }
});
setInterval(() => {
  if (lastTime) {
    let s = Math.floor((Date.now() - lastTime) / 1000);
    el("updated").textContent = `最近更新 · ${s < 5 ? "刚刚" : s + " 秒前"}`;
  }
}, 1000);
async function checkAuth() {
  try {
    const response = await fetch("/api/me", { cache: "no-store" });
    authenticated = response.ok;
    document.body.classList.toggle("authenticated", authenticated);
    if (authenticated) {
      sessionStorage.removeItem("vps_auto_attempt");
      await refresh();
      return;
    }
    const error = new URLSearchParams(location.search).get("auth");
    if (error) {
      document.querySelector("#loginMessage").textContent =
        error === "missing"
          ? "请先登录 Home，再返回这里授权。"
          : error === "unavailable"
            ? "Home 认证服务暂时不可用，请稍后重试。"
            : "当前 Home 会话已失效，或账号不是管理员。";
      return;
    }
    if (sessionStorage.getItem("vps_manual_logout") === "1") return;
    if (sessionStorage.getItem("vps_auto_attempt") === "1") {
      document.querySelector("#loginMessage").textContent =
        "自动授权未完成，请点击按钮重试。";
      return;
    }
    sessionStorage.setItem("vps_auto_attempt", "1");
    location.replace(
      "https://home.zhaoyouning.com/vps-auth-bridge.html?auto=1",
    );
  } catch (e) {
    document.querySelector("#loginMessage").textContent =
      "无法连接认证服务，请稍后刷新页面。";
  }
}
document.querySelector("#homeLogin").addEventListener("click", () => {
  sessionStorage.removeItem("vps_manual_logout");
  document.querySelector("#loginMessage").textContent =
    "正在打开 Home 登录窗口…";
  loginPopup = window.open(
    "https://home.zhaoyouning.com/vps-auth-bridge.html",
    "home-vps-auth",
    "width=480,height=500",
  );
  if (!loginPopup)
    document.querySelector("#loginMessage").textContent =
      "浏览器拦截了弹窗，请允许此站点打开弹窗后重试。";
});
window.addEventListener("message", async (event) => {
  if (
    event.origin !== "https://home.zhaoyouning.com" ||
    event.source !== loginPopup
  )
    return;
  if (event.data?.type === "vps-home-auth-missing") {
    document.querySelector("#loginMessage").textContent =
      "请先在 Home 登录，再回到这里授权。";
    return;
  }
  if (event.data?.type !== "vps-home-auth") return;
  const token = event.data.token;
  if (typeof token !== "string") return;
  document.querySelector("#loginMessage").textContent = "正在验证管理员身份…";
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) {
      document.querySelector("#loginMessage").textContent =
        response.status === 403
          ? "Home 登录已失效，或当前账号不是管理员。请先在 Home 重新登录。"
          : "Home 登录已失效，请先在 Home 重新登录。";
      return;
    }
    loginPopup?.close();
    loginPopup = null;
    authenticated = true;
    sessionStorage.removeItem("vps_auto_attempt");
    history.replaceState(null, "", "/");
    document.body.classList.add("authenticated");
    await refresh();
  } catch (e) {
    document.querySelector("#loginMessage").textContent =
      "认证服务暂时不可用，请稍后再试。";
  }
});
document.querySelector("#logout").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  authenticated = false;
  nodes = [];
  sessionStorage.setItem("vps_manual_logout", "1");
  document.body.classList.remove("authenticated");
  document.querySelector("#loginMessage").textContent = "已退出登录。";
});
checkAuth();
setInterval(() => {
  if (authenticated) refresh();
}, 10000);

const taskDialog = el("taskDialog");
let taskData = [],
  taskFilter = "all",
  taskNode = null,
  taskRequest = 0;
const taskDate = (seconds) =>
  seconds
    ? new Date(seconds * 1000).toLocaleString("zh-CN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";
const taskStatus = {
  success: ["成功", "success"],
  failed: ["失败", "failed"],
  running: ["运行中", "running"],
  never: ["尚无记录", "muted"],
  inactive: ["未启用", "muted"],
  triggered: ["已触发，结果未知", "unknown"],
};
function renderTasks() {
  let filtered = taskData.filter(
    (t) =>
      taskFilter === "all" ||
      (taskFilter === "custom" && t.category === "custom") ||
      (taskFilter === "failed" && t.status === "failed"),
  );
  el("taskList").innerHTML = filtered.length
    ? filtered
        .map((t) => {
          let [label, tone] = taskStatus[t.status] || ["未知", "muted"];
          let exit =
            t.exitCode == null
              ? "—"
              : esc(t.exitCode) +
                (t.status === "success" && t.exitCode !== 0
                  ? "（服务允许）"
                  : "");
          return `<article class="task-item"><div class="task-item-top"><div><strong>${esc(t.name)}</strong><span class="task-kind">${t.kind === "cron" ? "cron" : "systemd"}</span>${t.category === "custom" ? '<span class="task-kind custom">自定义</span>' : ""}</div><span class="task-state ${tone}">${label}</span></div><div class="task-details"><div><small>计划</small><span>${esc(t.schedule)}</span></div><div><small>上次执行</small><span>${taskDate(t.lastRun)}</span></div><div><small>下次计划</small><span>${taskDate(t.nextRun)}</span></div><div><small>耗时 / 退出码</small><span>${t.duration != null ? esc(t.duration) + " 秒" : "—"} / ${exit}</span></div></div>${t.detail ? `<p class="task-detail">${esc(t.detail)}</p>` : ""}<p class="task-source">${esc(t.source)} · ${esc(t.owner)}</p></article>`;
        })
        .join("")
    : '<div class="task-empty">当前筛选下没有定时任务。</div>';
}
document.querySelector("#grid").addEventListener("click", (e) => {
  const button = e.target.closest(".task-open");
  if (button) openTasks(button.dataset.node);
});
document.querySelectorAll(".view-switch button").forEach((button) =>
  button.addEventListener("click", () => {
    view = button.dataset.view;
    document.querySelectorAll(".view-switch button").forEach((item) => {
      let active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    render();
  }),
);
el("mapMarkers").addEventListener("click", (e) => {
  let pin = e.target.closest("[data-city]");
  if (pin) selectMapCity(pin.dataset.city);
});
el("mapMarkers").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    let pin = e.target.closest("[data-city]");
    if (pin) {
      e.preventDefault();
      selectMapCity(pin.dataset.city);
    }
  }
});
el("mapLabels").addEventListener("click", (e) => {
  const node = e.target.closest(".map-label-node[data-node]");
  if (!node) return;
  selectedNodeId = node.dataset.node;
  render();
});
window.addEventListener("resize", () =>
  requestAnimationFrame(updateMapConnectors),
);
el("mapNodeList").addEventListener("click", (e) => {
  let task = e.target.closest(".task-open");
  if (task) {
    selectedNodeId = task.dataset.node;
    render();
    openTasks(task.dataset.node);
    return;
  }
  let row = e.target.closest(".map-node-main");
  if (row) {
    selectedNodeId = row.dataset.node;
    render();
  }
});
async function openTasks(nodeId) {
  let node = nodes.find((n) => n.id === nodeId);
  if (!node) return;
  taskNode = nodeId;
  taskData = [];
  taskFilter = "all";
  document
    .querySelectorAll("[data-task-filter]")
    .forEach((b) =>
      b.classList.toggle("active", b.dataset.taskFilter === "all"),
    );
  el("taskTitle").textContent = node.name;
  el("taskMeta").textContent = "正在读取任务状态…";
  el("taskSummary").textContent = "";
  el("taskList").innerHTML = '<div class="task-empty">正在加载…</div>';
  taskDialog.showModal();
  let request = ++taskRequest;
  try {
    let res = await fetch("/api/tasks?node=" + encodeURIComponent(nodeId), {
      cache: "no-store",
    });
    if (request !== taskRequest) return;
    if (res.status === 401) {
      el("taskList").innerHTML =
        '<div class="task-empty">会话已失效，请重新登录。</div>';
      return;
    }
    if (!res.ok) throw Error("HTTP " + res.status);
    let data = await res.json();
    taskData = data.tasks || [];
    let stale = !data.collectedAt || Date.now() / 1000 - data.collectedAt > 600;
    el("taskMeta").textContent = data.collectedAt
      ? "采集于 " + taskDate(data.collectedAt) + (stale ? " · 数据已过期" : "")
      : "尚未收到任务数据";
    el("taskSummary").textContent =
      `${taskData.length} 项任务 · ${taskData.filter((t) => t.status === "failed").length} 项失败 · ${taskData.filter((t) => t.category === "custom").length} 项自定义`;
    renderTasks();
  } catch (err) {
    if (request === taskRequest)
      el("taskList").innerHTML =
        '<div class="task-empty">读取失败：' + esc(err.message) + "</div>";
  }
}
document.querySelectorAll("[data-task-filter]").forEach((b) =>
  b.addEventListener("click", () => {
    taskFilter = b.dataset.taskFilter;
    document
      .querySelectorAll("[data-task-filter]")
      .forEach((x) => x.classList.toggle("active", x === b));
    renderTasks();
  }),
);
el("taskClose").addEventListener("click", () => taskDialog.close());
taskDialog.addEventListener("click", (e) => {
  if (e.target === taskDialog) taskDialog.close();
});
taskDialog.addEventListener("close", () => {
  taskRequest++;
  taskNode = null;
});

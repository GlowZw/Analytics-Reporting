/**
 * script.js — Fleet Operations Dashboard
 *
 * Responsibilities:
 *  - Bootstrap the application on DOMContentLoaded
 *  - Fetch fleet + maintenance data (from data.js API layer)
 *  - Render KPI cards with animated count-up
 *  - Create and update Chart.js visualizations
 *  - Render and manage sortable/searchable data tables
 *  - Handle sidebar navigation between views
 *  - Apply vehicle + date-range filters
 *  - Export vehicle table data to CSV
 */

"use strict";

/* ═══════════════════════════════════════════════════════════════
   1. CHART.JS GLOBAL DEFAULTS
═══════════════════════════════════════════════════════════════ */
Chart.defaults.color          = "#8b949e";
Chart.defaults.borderColor    = "#21262d";
Chart.defaults.font.family    = "Inter, Segoe UI, system-ui, sans-serif";
Chart.defaults.font.size      = 12;
Chart.defaults.plugins.legend.display = false;
Chart.defaults.plugins.tooltip.backgroundColor = "#1f2937";
Chart.defaults.plugins.tooltip.borderColor     = "#30363d";
Chart.defaults.plugins.tooltip.borderWidth     = 1;
Chart.defaults.plugins.tooltip.padding         = 10;
Chart.defaults.plugins.tooltip.cornerRadius    = 8;
Chart.defaults.plugins.tooltip.titleColor      = "#e6edf3";
Chart.defaults.plugins.tooltip.bodyColor       = "#8b949e";

/* ═══════════════════════════════════════════════════════════════
   2. APPLICATION STATE
═══════════════════════════════════════════════════════════════ */
const state = {
  currentView:  "dashboard",
  filters: {
    vehicleId:  "ALL",
    startMonth: 0,
    endMonth:   11,
  },
  fleetData:       null,
  maintenanceData: null,
  tableData:       [],   /* current table rows */
  tableSort:       { key: "id", dir: "asc" },
  tableSearch:     "",
  tablePage:       1,
  tablePageSize:   8,
};

/* Chart instance registry — allows updates without re-creation */
const charts = {};

/* ═══════════════════════════════════════════════════════════════
   3. DOM ELEMENT REFERENCES
═══════════════════════════════════════════════════════════════ */
const el = {
  sidebar:         document.getElementById("sidebar"),
  sidebarOverlay:  document.getElementById("sidebarOverlay"),
  menuToggle:      document.getElementById("menuToggle"),
  navLinks:        document.querySelectorAll(".sidebar__link"),
  views:           document.querySelectorAll(".view"),
  activeViewLabel: document.getElementById("activeViewLabel"),
  loadingOverlay:  document.getElementById("loadingOverlay"),
  vehicleFilter:   document.getElementById("vehicleFilter"),
  startMonth:      document.getElementById("startMonth"),
  endMonth:        document.getElementById("endMonth"),
  applyFilters:    document.getElementById("applyFilters"),
  exportCsv:       document.getElementById("exportCsv"),
  vehicleTableBody:document.getElementById("vehicleTableBody"),
  eventsTableBody: document.getElementById("eventsTableBody"),
  tableSearch:     document.getElementById("tableSearch"),
  tableCount:      document.getElementById("tableCount"),
  pagination:      document.getElementById("pagination"),
  liveClock:       document.getElementById("liveClock"),
  lastUpdated:     document.getElementById("lastUpdated"),
  toastContainer:  document.getElementById("toastContainer"),
};

/* ═══════════════════════════════════════════════════════════════
   4. UTILITY FUNCTIONS
═══════════════════════════════════════════════════════════════ */

/**
 * Formats a number to a fixed decimal string, no rounding artifacts.
 * @param {number} n
 * @param {number} [decimals=1]
 * @returns {string}
 */
function fmt(n, decimals = 1) {
  if (n === null || n === undefined || isNaN(n)) return "--";
  return Number(n).toLocaleString("en-ZA", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Formats as United States Dollar currency.
 * @param {number} n
 * @returns {string}
 */
function fmtCurrency(n) {
  if (n === null || n === undefined) return "--";
  return Number(n).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
}

/**
 * Animated counter that counts from 0 to a target value.
 * @param {HTMLElement} el     - Target DOM element
 * @param {number}      target - Final numeric value
 * @param {string}      suffix - e.g. "%", " hrs"
 * @param {number}      decimals
 * @param {number}      [duration=800] - ms
 */
function animateCount(el, target, suffix = "", decimals = 1, duration = 800) {
  if (!el || isNaN(target)) return;
  const start     = performance.now();
  const startVal  = 0;

  function step(now) {
    const elapsed  = now - start;
    const progress = Math.min(elapsed / duration, 1);
    /* Ease-out cubic */
    const eased    = 1 - Math.pow(1 - progress, 3);
    const current  = startVal + (target - startVal) * eased;
    el.textContent = fmt(current, decimals) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

/**
 * Shows a toast notification.
 * @param {string} message
 * @param {'success'|'error'|'info'} [type='info']
 */
function showToast(message, type = "info") {
  const toast       = document.createElement("div");
  toast.className   = `toast toast--${type}`;
  toast.textContent = message;
  el.toastContainer.appendChild(toast);
  /* Remove from DOM after animation completes */
  setTimeout(() => toast.remove(), 3100);
}

/**
 * Calculates uptime % for a vehicle from active/total hours.
 * @param {number} activeHours
 * @param {number} totalHours
 * @returns {number}
 */
function calcUptime(activeHours, totalHours) {
  if (!totalHours) return 0;
  return (activeHours / totalHours) * 100;
}

/**
 * Returns the CSS class for a progress bar fill based on value.
 * @param {number} pct
 * @returns {string} Hex color
 */
function uptimeColor(pct) {
  if (pct >= 85) return "#10b981";   /* green */
  if (pct >= 70) return "#f59e0b";   /* orange */
  return "#ef4444";                  /* red */
}

/* ═══════════════════════════════════════════════════════════════
   5. SIDEBAR & NAVIGATION
═══════════════════════════════════════════════════════════════ */

/**
 * Switches the active view (section) and highlights the correct nav link.
 * @param {string} viewName — 'dashboard' | 'fleet' | 'maintenance'
 */
function switchView(viewName) {
  state.currentView = viewName;

  /* Update nav link active states */
  el.navLinks.forEach(link => {
    link.classList.toggle("active", link.dataset.view === viewName);
  });

  /* Show/hide view sections */
  el.views.forEach(view => {
    view.classList.toggle("active", view.id === `view-${viewName}`);
  });

  /* Update header subtitle */
  const labels = {
    dashboard:   "Overview — All Vehicles",
    fleet:       "Fleet Performance",
    maintenance: "Maintenance Operations",
  };
  el.activeViewLabel.textContent = labels[viewName] || "";

  /* Close mobile sidebar */
  closeMobileSidebar();

  /* Re-render charts for the new view to handle canvas resize */
  setTimeout(() => {
    Object.values(charts).forEach(c => c && c.resize && c.resize());
  }, 50);
}

function openMobileSidebar() {
  el.sidebar.classList.add("open");
  el.sidebarOverlay.classList.add("visible");
  document.body.style.overflow = "hidden";
}

function closeMobileSidebar() {
  el.sidebar.classList.remove("open");
  el.sidebarOverlay.classList.remove("visible");
  document.body.style.overflow = "";
}

/* ═══════════════════════════════════════════════════════════════
   6. KPI CARD RENDERING
═══════════════════════════════════════════════════════════════ */

/**
 * Populates the overview KPI cards with fleet + maintenance summary data.
 * Triggers animated count-up on each value.
 */
function renderKpiCards(fleet, maint) {
  const fs = fleet.summary;
  const ms = maint.summary;

  /* Uptime */
  animateCount(document.getElementById("kv-uptime"),    fs.uptime,            "%",    1);
  /* Fuel efficiency */
  animateCount(document.getElementById("kv-fuel"),      fs.fuelEfficiency,    " km/L", 1);
  /* Average maintenance cost */
  animateCount(document.getElementById("kv-cost"),      ms.avgCostPerVehicle, "",     0);
  document.getElementById("kv-cost").textContent = fmtCurrency(ms.avgCostPerVehicle);
  /* Utilization rate */
  animateCount(document.getElementById("kv-util"),      fs.utilizationRate,   "%",    1);
  /* Fleet availability */
  animateCount(document.getElementById("kv-avail"),     fs.fleetAvailability, "%",    1);
  /* Downtime */
  animateCount(document.getElementById("kv-downtime"),  fs.totalDowntime,     " hrs", 0);
  /* MTTR */
  animateCount(document.getElementById("kv-mttr"),      ms.mttr,              " hrs", 1);
  /* MTBF */
  animateCount(document.getElementById("kv-mtbf"),      ms.mtbf,              " hrs", 0);
}

/**
 * Populates the Fleet view specific KPI cards.
 */
function renderFleetKpiCards(fleet) {
  const fs = fleet.summary;
  document.getElementById("fv-distance").textContent  = fmt(fs.totalDistance, 0)  + " km";
  document.getElementById("fv-fuelTotal").textContent = fmt(fs.totalFuelConsumed, 0) + " L";
  document.getElementById("fv-idle").textContent      = fmt(fs.idleTime, 0) + " hrs";
  document.getElementById("fv-cpk").textContent       = "$ " + fmt(fs.costPerKm, 2) + "/km";
}

/**
 * Populates the Maintenance view specific KPI cards.
 */
function renderMaintenanceKpiCards(maint) {
  const ms = maint.summary;
  document.getElementById("mv-breakdowns").textContent = ms.totalBreakdowns;
  document.getElementById("mv-mttr").textContent       = fmt(ms.mttr, 1) + " hrs";
  document.getElementById("mv-mtbf").textContent       = fmt(ms.mtbf, 0) + " hrs";
  document.getElementById("mv-totalCost").textContent  = fmtCurrency(ms.totalMaintenanceCost);
}

/* ═══════════════════════════════════════════════════════════════
   7. CHART HELPERS
═══════════════════════════════════════════════════════════════ */

/**
 * Chart.js plugin: draws a gradient fill under line charts.
 * Used inline per dataset config.
 */
function createGradient(ctx, colorHex) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 280);
  gradient.addColorStop(0,   colorHex + "44"); /* ~27% opacity */
  gradient.addColorStop(1,   colorHex + "00"); /* transparent  */
  return gradient;
}

/**
 * Safely creates or updates a Chart.js instance.
 * Destroys any existing chart on the canvas before creating a new one.
 * @param {string}  canvasId - Target <canvas> element id
 * @param {Object}  config   - Full Chart.js config object
 * @returns {Chart}
 */
function createChart(canvasId, config) {
  /* Destroy existing chart to prevent canvas re-use errors */
  if (charts[canvasId]) {
    charts[canvasId].destroy();
  }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const chart = new Chart(canvas, config);
  charts[canvasId] = chart;
  return chart;
}

/* ═══════════════════════════════════════════════════════════════
   8. CHART RENDERING FUNCTIONS
═══════════════════════════════════════════════════════════════ */

/** Line chart: monthly fuel consumption (litres) */
function renderFuelChart(labels, fuelData) {
  const canvas = document.getElementById("chartFuel");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  createChart("chartFuel", {
    type: "line",
    data: {
      labels,
      datasets: [{
        label:           "Fuel Used (L)",
        data:            fuelData,
        borderColor:     "#3b82f6",
        backgroundColor: createGradient(ctx, "#3b82f6"),
        borderWidth:     2.5,
        pointBackgroundColor: "#3b82f6",
        pointBorderColor:     "#161b22",
        pointBorderWidth:     2,
        pointRadius:     4,
        pointHoverRadius:6,
        tension:         0.4,
        fill:            true,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      interaction:   { mode: "index", intersect: false },
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y.toLocaleString()} litres`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: "#21262d" },
          ticks: { color: "#8b949e", maxTicksLimit: 12 },
        },
        y: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => v.toLocaleString() + " L",
          },
          beginAtZero: false,
        },
      },
    },
  });
}

/** Bar chart: maintenance cost per vehicle */
function renderMaintCostChart(vehicles, costs) {
  createChart("chartMaintCost", {
    type: "bar",
    data: {
      labels: vehicles,
      datasets: [{
        label:           "Maintenance Cost ($)",
        data:            costs,
        backgroundColor: costs.map(c =>
          c > 3000 ? "rgba(239,68,68,0.7)"   :
          c > 1500 ? "rgba(245,158,11,0.7)"  :
                     "rgba(16,185,129,0.7)"
        ),
        borderColor:     costs.map(c =>
          c > 3000 ? "#ef4444" : c > 1500 ? "#f59e0b" : "#10b981"
        ),
        borderWidth:     1,
        borderRadius:    6,
        borderSkipped:   false,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` $ ${ctx.parsed.y.toLocaleString()}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#8b949e", maxRotation: 35 },
        },
        y: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => "$ " + (v / 1000).toFixed(0) + "k",
          },
          beginAtZero: true,
        },
      },
    },
  });
}

/** Doughnut chart: scheduled vs unscheduled maintenance */
function renderMaintSplitChart(scheduledPct, unscheduledPct) {
  createChart("chartMaintSplit", {
    type: "doughnut",
    data: {
      labels: ["Scheduled", "Unscheduled"],
      datasets: [{
        data:            [scheduledPct, unscheduledPct],
        backgroundColor: ["rgba(16,185,129,0.8)", "rgba(239,68,68,0.8)"],
        borderColor:     ["#10b981", "#ef4444"],
        borderWidth:     2,
        hoverOffset:     6,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      cutout:        "70%",
      plugins: {
        legend: {
          display:  true,
          position: "bottom",
          labels: {
            color:      "#8b949e",
            padding:    16,
            boxWidth:   12,
            font:       { size: 12 },
            usePointStyle: true,
          },
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed}%`,
          },
        },
      },
    },
  });
}

/** Line chart: monthly fleet downtime (hours) */
function renderDowntimeChart(labels, downtimeData) {
  const canvas = document.getElementById("chartDowntime");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  createChart("chartDowntime", {
    type: "line",
    data: {
      labels,
      datasets: [{
        label:           "Downtime (hrs)",
        data:            downtimeData,
        borderColor:     "#ef4444",
        backgroundColor: createGradient(ctx, "#ef4444"),
        borderWidth:     2.5,
        pointBackgroundColor: "#ef4444",
        pointBorderColor:     "#161b22",
        pointBorderWidth:     2,
        pointRadius:     4,
        pointHoverRadius:6,
        tension:         0.4,
        fill:            true,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      interaction:   { mode: "index", intersect: false },
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y} hrs downtime`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: "#21262d" },
          ticks: { color: "#8b949e" },
        },
        y: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => v + " hrs",
          },
          beginAtZero: true,
        },
      },
    },
  });
}

/** Bar chart: monthly breakdown counts (Fleet view) */
function renderBreakdownsChart(labels, breakdownData) {
  createChart("chartBreakdowns", {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label:           "Breakdowns",
        data:            breakdownData,
        backgroundColor: "rgba(239,68,68,0.7)",
        borderColor:     "#ef4444",
        borderWidth:     1,
        borderRadius:    6,
        borderSkipped:   false,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y} breakdowns`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#8b949e" } },
        y: {
          grid: { color: "#21262d" },
          ticks: { color: "#8b949e", stepSize: 1 },
          beginAtZero: true,
        },
      },
    },
  });
}

/** Line chart: monthly MTTR trend (Maintenance view) */
function renderMttrChart(labels, mttrData) {
  const canvas = document.getElementById("chartMttr");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  createChart("chartMttr", {
    type: "line",
    data: {
      labels,
      datasets: [{
        label:           "MTTR (hrs)",
        data:            mttrData,
        borderColor:     "#f59e0b",
        backgroundColor: createGradient(ctx, "#f59e0b"),
        borderWidth:     2.5,
        pointBackgroundColor: "#f59e0b",
        pointBorderColor:     "#161b22",
        pointBorderWidth:     2,
        pointRadius:     4,
        pointHoverRadius:6,
        tension:         0.4,
        fill:            true,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y.toFixed(1)} hrs avg repair time`,
          },
        },
      },
      scales: {
        x: { grid: { color: "#21262d" }, ticks: { color: "#8b949e" } },
        y: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => v + " hrs",
          },
          beginAtZero: false,
        },
      },
    },
  });
}

/** Bar chart: monthly distance covered (Fleet view) */
function renderDistanceChart(labels, distanceData) {
  createChart("chartDistance", {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label:           "Distance (km)",
        data:            distanceData,
        backgroundColor: "rgba(6,182,212,0.7)",
        borderColor:     "#06b6d4",
        borderWidth:     1,
        borderRadius:    6,
        borderSkipped:   false,
      }],
    },
    options: {
      responsive:    true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y.toLocaleString()} km`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#8b949e" } },
        y: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => (v / 1000).toFixed(0) + "k km",
          },
          beginAtZero: false,
        },
      },
    },
  });
}

/** Horizontal bar chart: utilization rate per vehicle */
function renderUtilizationChart(vehicles) {
  const labels = vehicles.map(v => v.name);
  const data   = vehicles.map(v => +calcUptime(v.activeHours, v.totalHours).toFixed(1));
  const colors = data.map(d =>
    d >= 85 ? "rgba(16,185,129,0.75)"  :
    d >= 70 ? "rgba(245,158,11,0.75)"  :
              "rgba(239,68,68,0.75)"
  );

  createChart("chartUtilization", {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label:           "Utilization %",
        data,
        backgroundColor: colors,
        borderColor:     colors.map(c => c.replace("0.75", "1")),
        borderWidth:     1,
        borderRadius:    6,
        borderSkipped:   false,
      }],
    },
    options: {
      indexAxis:     "y",  /* horizontal bars */
      responsive:    true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.x}% utilization`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: "#21262d" },
          ticks: {
            color: "#8b949e",
            callback: v => v + "%",
          },
          max: 100,
          beginAtZero: true,
        },
        y: { grid: { display: false }, ticks: { color: "#8b949e" } },
      },
    },
  });
}

/* ═══════════════════════════════════════════════════════════════
   9. VEHICLE TABLE
═══════════════════════════════════════════════════════════════ */

/**
 * Enriches raw vehicle data with computed fields, then stores in state.
 */
function prepareTableData(vehicles) {
  state.tableData = vehicles.map(v => ({
    ...v,
    fuelEff: v.fuelUsed > 0 ? +(v.distance / v.fuelUsed).toFixed(1) : 0,
    uptime:  +calcUptime(v.activeHours, v.totalHours).toFixed(1),
  }));
}

/** Sorts state.tableData in place by state.tableSort */
function sortTableData() {
  const { key, dir } = state.tableSort;
  state.tableData.sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (typeof av === "string") {
      return dir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    return dir === "asc" ? av - bv : bv - av;
  });
}

/** Filters table rows by search term */
function filteredTableRows() {
  const term = state.tableSearch.toLowerCase();
  if (!term) return state.tableData;
  return state.tableData.filter(r =>
    r.id.toLowerCase().includes(term)        ||
    r.name.toLowerCase().includes(term)      ||
    r.type.toLowerCase().includes(term)      ||
    r.status.toLowerCase().includes(term)
  );
}

/** Renders the visible page of the vehicle table */
function renderVehicleTable() {
  sortTableData();
  const rows     = filteredTableRows();
  const total    = rows.length;
  const start    = (state.tablePage - 1) * state.tablePageSize;
  const pageRows = rows.slice(start, start + state.tablePageSize);

  /* Update row count label */
  el.tableCount.textContent =
    `Showing ${start + 1}–${Math.min(start + pageRows.length, total)} of ${total} records`;

  /* Build table rows */
  el.vehicleTableBody.innerHTML = pageRows.map(v => {
    const uptimePct   = v.uptime;
    const fillColor   = uptimeColor(uptimePct);
    const statusClass =
      v.status === "Active"      ? "status-badge--active"      :
      v.status === "In Repair"   ? "status-badge--repair"      :
                                   "status-badge--maintenance";

    return `
      <tr>
        <td class="font-mono">${v.id}</td>
        <td style="font-weight:500">${v.name}</td>
        <td class="text-muted">${v.type}</td>
        <td class="num">${v.distance.toLocaleString()}</td>
        <td class="num">${v.fuelUsed.toLocaleString()}</td>
        <td class="num">${fmt(v.fuelEff, 1)}</td>
        <td>
          <div class="progress-bar">
            <div class="progress-bar__track">
              <div class="progress-bar__fill" style="width:${uptimePct}%;background:${fillColor}"></div>
            </div>
            <span class="progress-bar__label" style="color:${fillColor}">${fmt(uptimePct, 1)}%</span>
          </div>
        </td>
        <td class="num ${v.downtime > 40 ? "text-red" : ""}">${v.downtime}</td>
        <td class="num">${fmtCurrency(v.maintenanceCost)}</td>
        <td><span class="status-badge ${statusClass}">${v.status}</span></td>
      </tr>`;
  }).join("");

  /* Render pagination */
  renderPagination(total);

  /* Update sort header highlights */
  document.querySelectorAll(".data-table th").forEach(th => {
    th.classList.toggle("sorted", th.dataset.sort === state.tableSort.key);
  });
}

/** Builds pagination buttons */
function renderPagination(total) {
  const pages = Math.ceil(total / state.tablePageSize);
  if (pages <= 1) { el.pagination.innerHTML = ""; return; }

  let html = "";
  for (let i = 1; i <= pages; i++) {
    html += `<button class="pagination__btn ${i === state.tablePage ? "active" : ""}"
      data-page="${i}">${i}</button>`;
  }
  el.pagination.innerHTML = html;

  el.pagination.querySelectorAll(".pagination__btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tablePage = +btn.dataset.page;
      renderVehicleTable();
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   10. MAINTENANCE EVENTS TABLE
═══════════════════════════════════════════════════════════════ */

function renderEventsTable(events) {
  if (!events || !events.length) {
    el.eventsTableBody.innerHTML =
      `<tr><td colspan="6" style="text-align:center;color:var(--color-text-muted);padding:var(--space-8)">No maintenance events recorded for this period.</td></tr>`;
    return;
  }

  el.eventsTableBody.innerHTML = events.map(e => {
    const typeClass = e.type === "Scheduled" ? "event-badge--scheduled" : "event-badge--unscheduled";
    return `
      <tr>
        <td class="font-mono" style="color:var(--color-text-muted);font-size:var(--text-xs)">${e.date}</td>
        <td>${e.vehicleId}</td>
        <td><span class="event-badge ${typeClass}">${e.type}</span></td>
        <td style="max-width:240px;overflow:hidden;text-overflow:ellipsis">${e.description}</td>
        <td class="num">${e.duration}</td>
        <td class="num">${fmtCurrency(e.cost)}</td>
      </tr>`;
  }).join("");
}

/* ═══════════════════════════════════════════════════════════════
   11. VEHICLE FILTER DROPDOWN
═══════════════════════════════════════════════════════════════ */

async function populateVehicleFilter() {
  const vehicles = await fetchVehicles();
  const opts     = vehicles.map(v =>
    `<option value="${v.id}">${v.id} — ${v.name}</option>`
  ).join("");
  el.vehicleFilter.innerHTML =
    `<option value="ALL">All Vehicles</option>` + opts;
}

/* ═══════════════════════════════════════════════════════════════
   12. CSV EXPORT
═══════════════════════════════════════════════════════════════ */

/**
 * Converts vehicle table data to CSV and triggers a browser download.
 */
function exportToCsv() {
  const headers = [
    "Vehicle ID","Name","Type","Distance (km)","Fuel Used (L)",
    "Fuel Efficiency (km/L)","Uptime %","Downtime (hrs)","Maintenance Cost (R)","Status"
  ];

  const rows = filteredTableRows().map(v => [
    v.id, v.name, v.type, v.distance, v.fuelUsed,
    fmt(v.fuelEff, 1), fmt(v.uptime, 1), v.downtime, v.maintenanceCost, v.status
  ]);

  const csvContent =
    [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(","))
      .join("\n");

  const blob    = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement("a");
  a.href        = url;
  a.download    = `fleet_data_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("CSV export complete — file saved.", "success");
}

/* ═══════════════════════════════════════════════════════════════
   13. DATA LOADING & DASHBOARD RENDER ORCHESTRATION
═══════════════════════════════════════════════════════════════ */

/**
 * Loads fleet + maintenance data for the current filter state,
 * then re-renders all KPI cards, charts, and tables.
 */
async function loadAndRender() {
  el.loadingOverlay.classList.remove("hidden");

  try {
    const filters = { ...state.filters };

    /* Fetch both datasets concurrently */
    const [fleetRes, maintRes] = await Promise.all([
      fetchFleetData(filters),
      fetchMaintenanceData(filters),
    ]);

    if (!fleetRes.success || !maintRes.success) {
      throw new Error("Data fetch returned unsuccessful response.");
    }

    state.fleetData       = fleetRes.data;
    state.maintenanceData = maintRes.data;

    const fleet = state.fleetData;
    const maint = state.maintenanceData;
    const labels = fleet.labels;

    /* ── KPI Cards ── */
    renderKpiCards(fleet, maint);
    renderFleetKpiCards(fleet);
    renderMaintenanceKpiCards(maint);

    /* ── Overview Charts ── */
    renderFuelChart(labels,   fleet.fuelConsumptionMonthly);
    renderMaintCostChart(
      maint.costPerVehicle.map(v => v.vehicleName.replace(" ", "\n")),
      maint.costPerVehicle.map(v => v.cost)
    );
    renderMaintSplitChart(maint.summary.scheduledPct, maint.summary.unscheduledPct);
    renderDowntimeChart(labels, fleet.downtimeMonthly);

    /* ── Fleet View Charts ── */
    renderDistanceChart(labels, fleet.distanceMonthly);
    renderUtilizationChart(fleet.vehicles);

    /* ── Maintenance View Charts ── */
    renderBreakdownsChart(maint.labels, maint.breakdownsMonthly);
    renderMttrChart(maint.labels, maint.mttrMonthly);

    /* ── Vehicle Table ── */
    prepareTableData(fleet.vehicles);
    state.tablePage = 1;
    renderVehicleTable();

    /* ── Maintenance Events Table ── */
    renderEventsTable(maint.events);

    /* Update last-refreshed timestamp */
    el.lastUpdated.textContent =
      `Last updated: ${new Date().toLocaleTimeString("en-ZA")}`;

  } catch (err) {
    console.error("[Dashboard] Failed to load data:", err);
    showToast("Failed to load dashboard data. Please retry.", "error");
  } finally {
    /* Fade out loading overlay */
    el.loadingOverlay.classList.add("hidden");
  }
}

/* ═══════════════════════════════════════════════════════════════
   14. LIVE CLOCK
═══════════════════════════════════════════════════════════════ */

function updateClock() {
  el.liveClock.textContent = new Date().toLocaleTimeString("en-ZA", { hour12: false });
}

/* ═══════════════════════════════════════════════════════════════
   15. EVENT LISTENERS
═══════════════════════════════════════════════════════════════ */

function bindEvents() {

  /* ── Sidebar navigation links ── */
  el.navLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      switchView(link.dataset.view);
    });
  });

  /* ── Mobile menu toggle ── */
  el.menuToggle.addEventListener("click", openMobileSidebar);
  el.sidebarOverlay.addEventListener("click", closeMobileSidebar);

  /* ── Apply filters button ── */
  el.applyFilters.addEventListener("click", () => {
    const start = +el.startMonth.value;
    const end   = +el.endMonth.value;

    if (start > end) {
      showToast("Start month must be before end month.", "error");
      return;
    }

    state.filters.vehicleId  = el.vehicleFilter.value;
    state.filters.startMonth = start;
    state.filters.endMonth   = end;
    loadAndRender();
  });

  /* ── Export CSV button ── */
  el.exportCsv.addEventListener("click", exportToCsv);

  /* ── Table column sort ── */
  document.querySelectorAll(".data-table th[data-sort]").forEach(th => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (state.tableSort.key === key) {
        state.tableSort.dir = state.tableSort.dir === "asc" ? "desc" : "asc";
      } else {
        state.tableSort.key = key;
        state.tableSort.dir = "asc";
      }
      state.tablePage = 1;
      renderVehicleTable();
    });
  });

  /* ── Table search input ── */
  el.tableSearch.addEventListener("input", (e) => {
    state.tableSearch = e.target.value;
    state.tablePage   = 1;
    renderVehicleTable();
  });

  /* ── Handle window resize: force chart re-layout ── */
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      Object.values(charts).forEach(c => c && c.resize && c.resize());
    }, 200);
  });
}

/* ═══════════════════════════════════════════════════════════════
   16. APP INITIALISATION
═══════════════════════════════════════════════════════════════ */

async function init() {
  /* Bind all UI events before any async work */
  bindEvents();

  /* Populate vehicle dropdown from simulated API */
  await populateVehicleFilter();

  /* Set initial active view */
  switchView("dashboard");

  /* Start live clock */
  updateClock();
  setInterval(updateClock, 1000);

  /* Load and render all dashboard data */
  await loadAndRender();
}

/* Start application when DOM is ready */
document.addEventListener("DOMContentLoaded", init);


function updateCurrentDate() {
  const now = new Date();

  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();

  const formattedDate = `${day}-${month}-${year}`;

  document.getElementById("currentDate").textContent = formattedDate;
}

// Run when page loads
updateCurrentDate();
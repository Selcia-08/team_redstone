const statusEl = document.getElementById("status");
const ordersTable = document.getElementById("orders-table");
const resultsEl = document.getElementById("results");
const totalDistanceEl = document.getElementById("total-distance");
const totalOrdersEl = document.getElementById("total-orders");
const totalCo2El = document.getElementById("total-co2");
const baselineDistanceEl = document.getElementById("baseline-distance");
const mapEl = document.getElementById("map");
const driverSelect = document.getElementById("driver-select");
const driverMetricsEl = document.getElementById("driver-metrics");
const driverRouteEl = document.getElementById("driver-route");
const companyMetricsEl = document.getElementById("company-metrics");

const palette = ["#4c6fff", "#ff8f5a", "#14b8a6", "#f97316", "#6366f1", "#ef4444", "#10b981"];
let map;
let routeLayers = [];
let cachedClusters = [];

async function checkHealth() {
  try {
    const res = await fetch("/health");
    if (!res.ok) throw new Error("offline");
    statusEl.textContent = "Backend: online";
  } catch (error) {
    statusEl.textContent = "Backend: offline";
  }
}

async function fetchOrders() {
  const res = await fetch("/orders");
  const data = await res.json();
  renderOrders(data.orders || []);
}

function renderOrders(orders) {
  ordersTable.innerHTML = "";
  orders.forEach((order) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${order.order_id}</td>
      <td>${order.phone || ""}</td>
      <td>${order.address || ""}</td>
      <td>${Number(order.latitude).toFixed(5)}</td>
      <td>${Number(order.longitude).toFixed(5)}</td>
      <td>${order.created_at ? order.created_at.split("T")[0] : ""}</td>
    `;
    ordersTable.appendChild(row);
  });
  totalOrdersEl.textContent = orders.length.toString();
  if (!orders.length) {
    mapEl.innerHTML = "<span>No orders yet</span>";
  }
}

async function simulateOrders() {
  const count = Number(document.getElementById("sim-count").value || 10);
  const centerLat = Number(document.getElementById("sim-lat").value || 37.7749);
  const centerLon = Number(document.getElementById("sim-lon").value || -122.4194);
  const spread = Number(document.getElementById("sim-spread").value || 0.03);

  await fetch("/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ count, center_lat: centerLat, center_lon: centerLon, spread }),
  });
  await fetchOrders();
}

async function addOrder() {
  const latitude = Number(document.getElementById("order-lat").value);
  const longitude = Number(document.getElementById("order-lon").value);
  const phone = document.getElementById("order-phone").value.trim();
  const address = document.getElementById("order-address").value.trim();

  await fetch("/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orders: [{ latitude, longitude, phone, address }] }),
  });
  await fetchOrders();
}

async function optimize() {
  const clusters = Number(document.getElementById("cluster-count").value || 3);
  const res = await fetch("/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clusters }),
  });
  const data = await res.json();

  if (data.error) {
    resultsEl.innerHTML = `<p>${data.error}</p>`;
    return;
  }

  totalDistanceEl.textContent = `${data.total_distance_km} km`;
  totalCo2El.textContent = `${data.total_co2_saved_kg} kg`;
  baselineDistanceEl.textContent = `${data.total_baseline_km} km`;
  cachedClusters = data.clusters || [];
  renderResults(data.clusters || []);
  renderMap(data.clusters || []);
  renderCompanyMetrics(data);
  renderDriverSelector(data.clusters || []);
}

function renderResults(clusters) {
  resultsEl.innerHTML = "";
  clusters.forEach((cluster, index) => {
    const card = document.createElement("div");
    card.className = "route-card";
    card.innerHTML = `
      <h3>Driver ${cluster.driver_id} · Cluster ${cluster.cluster_id}</h3>
      <div class="route-list">Distance: ${cluster.distance_km} km (baseline ${cluster.baseline_km} km)</div>
      <div class="route-list">CO₂ Saved: ${cluster.co2_saved_kg} kg</div>
      <div class="route-list">Route: ${cluster.order_ids.join(" → ")}</div>
    `;
    card.style.borderColor = palette[index % palette.length];
    resultsEl.appendChild(card);
  });
}

function initMap() {
  if (map) return;
  map = L.map("map").setView([37.7749, -122.4194], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
}

function clearRoutes() {
  routeLayers.forEach((layer) => layer.remove());
  routeLayers = [];
}

function renderMap(clusters) {
  initMap();
  clearRoutes();
  const allPoints = clusters.flatMap((cluster) => cluster.route || []);
  if (!allPoints.length) {
    return;
  }

  const bounds = L.latLngBounds(allPoints.map((p) => [p.latitude, p.longitude]));
  map.fitBounds(bounds.pad(0.2));

  clusters.forEach((cluster, index) => {
    const color = palette[index % palette.length];
    const route = cluster.route || [];
    if (!route.length) return;

    const latLngs = route.map((point) => [point.latitude, point.longitude]);
    const polyline = L.polyline(latLngs, { color, weight: 4 }).addTo(map);
    routeLayers.push(polyline);

    route.forEach((point, orderIndex) => {
      const marker = L.circleMarker([point.latitude, point.longitude], {
        radius: 6,
        color,
        fillColor: color,
        fillOpacity: 0.9,
      }).addTo(map);
      marker.bindPopup(
        `<strong>${point.order_id}</strong><br/>${point.address || ""}<br/>${point.phone || ""}<br/>Stop ${orderIndex + 1}`
      );
      routeLayers.push(marker);
    });
  });
}

function renderDriverSelector(clusters) {
  driverSelect.innerHTML = "";
  clusters.forEach((cluster) => {
    const option = document.createElement("option");
    option.value = cluster.driver_id;
    option.textContent = `Driver ${cluster.driver_id}`;
    driverSelect.appendChild(option);
  });
  if (clusters.length) {
    driverSelect.value = clusters[0].driver_id;
    renderDriverDashboard(clusters[0]);
  } else {
    driverMetricsEl.innerHTML = "";
    driverRouteEl.innerHTML = "";
  }
}

function renderDriverDashboard(cluster) {
  driverMetricsEl.innerHTML = "";
  const metrics = [
    { label: "Distance", value: `${cluster.distance_km} km` },
    { label: "CO₂ Saved", value: `${cluster.co2_saved_kg} kg` },
    { label: "Rating", value: cluster.rating },
    { label: "Streak", value: `${cluster.streak_days} days` },
  ];
  metrics.forEach((metric) => {
    const card = document.createElement("div");
    card.className = "metric-card";
    card.innerHTML = `<span>${metric.label}</span><strong>${metric.value}</strong>`;
    driverMetricsEl.appendChild(card);
  });

  driverRouteEl.innerHTML = "";
  const routeCard = document.createElement("div");
  routeCard.className = "route-card";
  routeCard.innerHTML = `
    <h3>Route Plan</h3>
    <div class="route-list">${cluster.route
      .map((stop, idx) => `${idx + 1}. ${stop.order_id} — ${stop.address || ""}`)
      .join("<br/>")}</div>
  `;
  driverRouteEl.appendChild(routeCard);
}

function renderCompanyMetrics(data) {
  if (!companyMetricsEl) return;
  companyMetricsEl.innerHTML = "";
  const metrics = [
    { label: "Total Distance", value: `${data.total_distance_km} km` },
    { label: "Baseline Distance", value: `${data.total_baseline_km} km` },
    { label: "CO₂ Saved", value: `${data.total_co2_saved_kg} kg` },
    { label: "Active Drivers", value: data.clusters ? data.clusters.length : 0 },
  ];
  metrics.forEach((metric) => {
    const card = document.createElement("div");
    card.className = "metric-card";
    card.innerHTML = `<span>${metric.label}</span><strong>${metric.value}</strong>`;
    companyMetricsEl.appendChild(card);
  });
}

checkHealth();
fetchOrders();

if (document.getElementById("simulate-btn")) {
  document.getElementById("simulate-btn").addEventListener("click", simulateOrders);
}

if (document.getElementById("add-order-btn")) {
  document.getElementById("add-order-btn").addEventListener("click", addOrder);
}

if (document.getElementById("optimize-btn")) {
  document.getElementById("optimize-btn").addEventListener("click", optimize);
}

if (driverSelect) {
  driverSelect.addEventListener("change", () => {
    const driverId = Number(driverSelect.value);
    const cluster = cachedClusters.find((item) => item.driver_id === driverId);
    if (cluster) {
      renderDriverDashboard(cluster);
    }
  });
}

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".tab-panel");
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.remove("active"));
    panels.forEach((panel) => panel.classList.remove("active"));
    tab.classList.add("active");
    const target = document.getElementById(tab.dataset.tab);
    if (target) {
      target.classList.add("active");
    }
  });
});

from __future__ import annotations

import csv
import json
import math
import os
import random
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Dict, List, Tuple

import numpy as np
from flask import Flask, jsonify, request
from flask_cors import CORS
from sklearn.cluster import KMeans
from dotenv import load_dotenv
from supabase import create_client

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
ORDERS_CSV = os.path.join(DATA_DIR, "orders.csv")
LATEST_ROUTES_JSON = os.path.join(DATA_DIR, "latest_routes.json")
FRONTEND_DIR = os.path.join(BASE_DIR, "..", "frontend")
DIST_DIR = os.path.join(FRONTEND_DIR, "dist")
STATIC_DIR = DIST_DIR if os.path.isdir(DIST_DIR) else FRONTEND_DIR

load_dotenv(os.path.join(BASE_DIR, ".env"))
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase = create_client(SUPABASE_URL, SUPABASE_KEY) if SUPABASE_URL and SUPABASE_KEY else None

app = Flask(
    __name__,
    static_folder=STATIC_DIR,
    static_url_path="",
)
CORS(app)


@app.route("/")
def index():
    if os.path.isdir(DIST_DIR):
        return app.send_static_file("index.html")
    return jsonify(
        {
            "message": "Frontend build not found. Run the Vite dev server or build the frontend.",
            "frontend_dir": FRONTEND_DIR,
        }
    )


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


def ensure_orders_file() -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(ORDERS_CSV):
        with open(ORDERS_CSV, "w", newline="") as file:
            writer = csv.DictWriter(
                file,
                fieldnames=[
                    "order_id",
                    "phone",
                    "address",
                    "service_level",
                    "time_window",
                    "package_size",
                    "fragility",
                    "co2_priority",
                    "emergency",
                    "otp_code",
                    "temp_contact",
                    "masked_phone",
                    "latitude",
                    "longitude",
                    "created_at",
                ],
            )
            writer.writeheader()


def read_orders() -> List[Dict[str, str]]:
    if supabase:
        response = supabase.table("orders").select("*").order("created_at", desc=True).execute()
        return response.data or []
    ensure_orders_file()
    with open(ORDERS_CSV, newline="") as file:
        reader = csv.DictReader(file)
        return list(reader)


def append_orders(new_orders: List[Dict[str, str]]) -> None:
    if supabase:
        supabase.table("orders").insert(new_orders).execute()
        return
    ensure_orders_file()
    with open(ORDERS_CSV, "a", newline="") as file:
        writer = csv.DictWriter(
            file,
            fieldnames=[
                "order_id",
                "phone",
                "address",
                "service_level",
                "time_window",
                "package_size",
                "fragility",
                "co2_priority",
                "emergency",
                "otp_code",
                "temp_contact",
                "masked_phone",
                "latitude",
                "longitude",
                "created_at",
            ],
        )
        for order in new_orders:
            writer.writerow(order)


def write_orders(new_orders: List[Dict[str, str]]) -> None:
    if supabase:
        supabase.table("route_stops").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        supabase.table("routes").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        supabase.table("tracking_events").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        supabase.table("notifications").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        supabase.table("orders").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        if new_orders:
            supabase.table("orders").insert(new_orders).execute()
        return
    ensure_orders_file()
    with open(ORDERS_CSV, "w", newline="") as file:
        writer = csv.DictWriter(
            file,
            fieldnames=[
                "order_id",
                "phone",
                "address",
                "service_level",
                "time_window",
                "package_size",
                "fragility",
                "co2_priority",
                "emergency",
                "otp_code",
                "temp_contact",
                "masked_phone",
                "latitude",
                "longitude",
                "created_at",
            ],
        )
        writer.writeheader()
        for order in new_orders:
            writer.writerow(order)


def compute_priority_score(order: Dict[str, str]) -> float:
    service_level = (order.get("service_level") or "standard").lower()
    time_window = (order.get("time_window") or "any").lower()
    package_size = float(order.get("package_size", 1.0) or 1.0)
    fragility = float(order.get("fragility", 0.2) or 0.2)
    co2_priority = float(order.get("co2_priority", 0.5) or 0.5)
    emergency = str(order.get("emergency", "false")).lower() == "true"

    urgency = 0.2
    if service_level == "premium":
        urgency = 0.7
    if emergency:
        urgency = 1.0

    window_boost = 0.2 if time_window in {"morning", "evening"} else 0.0
    size_penalty = min(package_size / 10.0, 1.0)
    score = (
        0.35 * urgency
        + 0.2 * co2_priority
        + 0.15 * fragility
        + 0.15 * window_boost
        + 0.15 * size_penalty
    )
    return round(score, 3)


def mask_phone(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) < 4:
        return phone
    return f"{digits[:2]}******{digits[-2:]}"


def allocate_premium_slots(orders: List[Dict[str, str]], daily_slots: int) -> Dict[str, int]:
    premium_orders = [o for o in orders if (o.get("service_level") or "").lower() == "premium"]
    grouped: Dict[str, List[Dict[str, str]]] = {}
    for order in premium_orders:
        created_at = order.get("created_at", "")
        day_key = created_at.split("T")[0] if created_at else "unknown"
        grouped.setdefault(day_key, []).append(order)

    allocated = 0
    for day_key, day_orders in grouped.items():
        day_orders.sort(key=compute_priority_score, reverse=True)
        day_allocated = 0
        for order in day_orders:
            if day_allocated < daily_slots:
                order["premium_allocated"] = "true"
                day_allocated += 1
                allocated += 1
            else:
                order["premium_allocated"] = "false"

    return {
        "premium_requested": len(premium_orders),
        "premium_allocated": allocated,
        "premium_overflow": max(0, len(premium_orders) - allocated),
    }


def haversine_km(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    lat1, lon1 = a
    lat2, lon2 = b
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)

    h = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def total_distance_km(route: List[Dict[str, float]]) -> float:
    if len(route) < 2:
        return 0.0
    total = 0.0
    for i in range(len(route) - 1):
        total += haversine_km(
            (route[i]["latitude"], route[i]["longitude"]),
            (route[i + 1]["latitude"], route[i + 1]["longitude"]),
        )
    return total


def osrm_route_path(points: List[Dict[str, float]]) -> Tuple[List[List[float]], float]:
    if len(points) < 2:
        return [], 0.0
    coords = ";".join(f"{p['longitude']},{p['latitude']}" for p in points)
    url = (
        "https://router.project-osrm.org/route/v1/driving/"
        + coords
        + "?overview=full&geometries=geojson"
    )
    try:
        with urllib.request.urlopen(url, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
        route = data.get("routes", [])[0]
        geometry = route.get("geometry", {}).get("coordinates", [])
        distance_km = route.get("distance", 0.0) / 1000.0
        latlon = [[lat, lon] for lon, lat in geometry]
        return latlon, round(distance_km, 3)
    except Exception:
        return [], 0.0


def save_latest_routes(payload: Dict[str, object]) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(LATEST_ROUTES_JSON, "w", encoding="utf-8") as file:
        json.dump(payload, file)


def load_latest_routes() -> Dict[str, object]:
    if not os.path.exists(LATEST_ROUTES_JSON):
        return {"clusters": []}
    with open(LATEST_ROUTES_JSON, "r", encoding="utf-8") as file:
        return json.load(file)


def fetch_latest_clusters() -> List[Dict[str, object]]:
    if not supabase:
        return []
    routes_data = (
        supabase.table("routes").select("*").order("created_at", desc=True).execute().data
        or []
    )
    clusters = []
    for idx, route_row in enumerate(routes_data):
        stops = (
            supabase.table("route_stops")
            .select(
                "stop_index,orders(order_id,address,latitude,longitude,phone,service_level,time_window,emergency,otp_code,temp_contact,masked_phone,co2_priority,fragility,package_size)"
            )
            .eq("route_id", route_row["id"])
            .order("stop_index")
            .execute()
            .data
            or []
        )
        route_points = []
        order_ids = []
        for stop in stops:
            order = stop.get("orders") or {}
            if not order:
                continue
            point = {
                "order_id": order.get("order_id"),
                "phone": order.get("phone", ""),
                "address": order.get("address", ""),
                "service_level": order.get("service_level", "standard"),
                "time_window": order.get("time_window", "any"),
                "package_size": float(order.get("package_size", 1.0) or 1.0),
                "fragility": float(order.get("fragility", 0.2) or 0.2),
                "co2_priority": float(order.get("co2_priority", 0.5) or 0.5),
                "emergency": bool(order.get("emergency", False)),
                "otp_code": order.get("otp_code", ""),
                "temp_contact": order.get("temp_contact", ""),
                "masked_phone": order.get("masked_phone", "") or mask_phone(order.get("phone", "")),
                "priority_score": compute_priority_score(order),
                "latitude": float(order.get("latitude", 0.0) or 0.0),
                "longitude": float(order.get("longitude", 0.0) or 0.0),
            }
            route_points.append(point)
            order_ids.append(point["order_id"])

        route_path, osrm_distance = osrm_route_path(route_points)
        distance_km = osrm_distance if osrm_distance > 0 else total_distance_km(route_points)
        clusters.append(
            {
                "cluster_id": route_row.get("cluster_id", idx),
                "driver_id": route_row.get("driver_id") or (route_row.get("cluster_id", idx) + 1),
                "order_ids": order_ids,
                "route": route_points,
                "route_path": route_path,
                "distance_km": round(distance_km, 3),
                "baseline_km": float(route_row.get("baseline_km", 0.0) or 0.0),
                "co2_saved_kg": float(route_row.get("co2_saved_kg", 0.0) or 0.0),
                "rating": round(4.2 + (idx % 6) * 0.1, 1),
                "streak_days": 4 + idx * 2,
            }
        )
    return clusters


def estimate_co2_saved_km(optimized_km: float, baseline_km: float, factor: float = 0.21) -> float:
    savings = max(0.0, baseline_km - optimized_km)
    return round(savings * factor, 3)


def nearest_neighbor_route(points: List[Dict[str, float]]) -> List[Dict[str, float]]:
    if not points:
        return []
    centroid_lat = sum(p["latitude"] for p in points) / len(points)
    centroid_lon = sum(p["longitude"] for p in points) / len(points)
    start = min(points, key=lambda p: haversine_km((p["latitude"], p["longitude"]), (centroid_lat, centroid_lon)))

    unvisited = points.copy()
    route = [start]
    unvisited.remove(start)
    while unvisited:
        last = route[-1]
        next_point = min(
            unvisited,
            key=lambda p: haversine_km(
                (last["latitude"], last["longitude"]),
                (p["latitude"], p["longitude"]),
            ),
        )
        route.append(next_point)
        unvisited.remove(next_point)
    return route


def two_opt(route: List[Dict[str, float]], max_iterations: int = 50) -> List[Dict[str, float]]:
    if len(route) < 4:
        return route

    def distance(a: Dict[str, float], b: Dict[str, float]) -> float:
        return haversine_km((a["latitude"], a["longitude"]), (b["latitude"], b["longitude"]))

    best = route
    improved = True
    iterations = 0

    while improved and iterations < max_iterations:
        improved = False
        iterations += 1
        for i in range(1, len(best) - 2):
            for j in range(i + 1, len(best) - 1):
                before = distance(best[i - 1], best[i]) + distance(best[j], best[j + 1])
                after = distance(best[i - 1], best[j]) + distance(best[i], best[j + 1])
                if after + 1e-6 < before:
                    best = best[:i] + list(reversed(best[i : j + 1])) + best[j + 1 :]
                    improved = True
        if improved:
            continue
    return best


def build_routes(orders: List[Dict[str, str]], k: int, premium_slots: int) -> Dict[str, object]:
    premium_summary = allocate_premium_slots(orders, premium_slots) if premium_slots else {
        "premium_requested": len([o for o in orders if o.get("service_level") == "premium"]),
        "premium_allocated": len([o for o in orders if o.get("service_level") == "premium"]),
        "premium_overflow": 0,
    }
    points = [
        {
            "order_id": order["order_id"],
            "phone": order.get("phone", ""),
            "address": order.get("address", ""),
            "service_level": order.get("service_level", "standard"),
            "time_window": order.get("time_window", "any"),
            "package_size": float(order.get("package_size", 1.0) or 1.0),
            "fragility": float(order.get("fragility", 0.2) or 0.2),
            "co2_priority": float(order.get("co2_priority", 0.5) or 0.5),
            "emergency": str(order.get("emergency", "false")).lower() == "true",
            "priority_score": compute_priority_score(order),
            "premium_allocated": order.get("premium_allocated", "true") == "true",
            "otp_code": order.get("otp_code", ""),
            "temp_contact": order.get("temp_contact", ""),
            "masked_phone": order.get("masked_phone", "") or mask_phone(order.get("phone", "")),
            "latitude": float(order["latitude"]),
            "longitude": float(order["longitude"]),
        }
        for order in orders
    ]

    coords = np.array(
        [[p["latitude"], p["longitude"], p["priority_score"] * 0.03] for p in points]
    )
    weights = np.array([1.0 + p["priority_score"] * 1.5 for p in points])
    k = max(1, min(k, len(points)))
    model = KMeans(n_clusters=k, random_state=42, n_init=10)
    labels = model.fit_predict(coords, sample_weight=weights)

    clusters: Dict[int, List[Dict[str, float]]] = {}
    for label, point in zip(labels, points):
        clusters.setdefault(int(label), []).append(point)

    output_clusters = []
    total_distance = 0.0
    total_baseline = 0.0
    for idx, group in sorted(clusters.items(), key=lambda item: item[0]):
        baseline_distance = total_distance_km(group)
        route = nearest_neighbor_route(group)
        route = two_opt(route)
        distance_km = total_distance_km(route)
        route_path, osrm_distance = osrm_route_path(route)
        if osrm_distance > 0:
            distance_km = osrm_distance
        total_distance += distance_km
        total_baseline += baseline_distance
        output_clusters.append(
            {
                "cluster_id": idx,
                "driver_id": idx + 1,
                "order_ids": [p["order_id"] for p in route],
                "route": route,
                "route_path": route_path,
                "distance_km": round(distance_km, 3),
                "baseline_km": round(baseline_distance, 3),
                "co2_saved_kg": estimate_co2_saved_km(distance_km, baseline_distance),
                "rating": round(4.2 + (idx % 6) * 0.1, 1),
                "streak_days": 4 + idx * 2,
            }
        )

    if supabase:
        supabase.table("routes").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        orders_lookup = {}
        try:
            records = supabase.table("orders").select("id,order_id").execute().data or []
            orders_lookup = {item["order_id"]: item["id"] for item in records}
        except Exception:
            orders_lookup = {}

        for cluster in output_clusters:
            route_insert = (
                supabase.table("routes")
                .insert(
                    {
                        "cluster_id": cluster["cluster_id"],
                        "driver_id": None,
                        "total_distance_km": cluster["distance_km"],
                        "baseline_km": cluster["baseline_km"],
                        "co2_saved_kg": cluster["co2_saved_kg"],
                        "status": "planned",
                    }
                )
                .execute()
            )
            route_id = (route_insert.data or [{}])[0].get("id")
            if not route_id:
                continue
            stops_payload = []
            for idx, stop in enumerate(cluster["route"]):
                order_uuid = orders_lookup.get(stop["order_id"])
                if not order_uuid:
                    continue
                stops_payload.append(
                    {
                        "route_id": route_id,
                        "order_id": order_uuid,
                        "stop_index": idx,
                        "otp_verified": False,
                    }
                )
            if stops_payload:
                supabase.table("route_stops").insert(stops_payload).execute()

    return {
        "clusters": output_clusters,
        "total_distance_km": round(total_distance, 3),
        "total_baseline_km": round(total_baseline, 3),
        "total_co2_saved_kg": estimate_co2_saved_km(total_distance, total_baseline),
        **premium_summary,
    }


def simulate_orders(count: int, center: Tuple[float, float], spread: float) -> List[Dict[str, str]]:
    lat_center, lon_center = center
    now = datetime.utcnow().isoformat()
    orders = []
    for _ in range(count):
        lat = lat_center + random.uniform(-spread, spread)
        lon = lon_center + random.uniform(-spread, spread)
        service_level = random.choices(
            ["standard", "premium", "emergency"], weights=[0.7, 0.25, 0.05]
        )[0]
        orders.append(
            {
                "order_id": f"ORD-{random.randint(100000, 999999)}",
                "phone": f"+91{random.randint(7000000000, 9999999999)}",
                "address": f"Sector {random.randint(1, 50)}, Block {random.randint(1, 20)}",
                "service_level": service_level,
                "time_window": random.choice(["morning", "afternoon", "evening", "any"]),
                "package_size": f"{random.uniform(0.5, 8.0):.2f}",
                "fragility": f"{random.uniform(0.1, 0.9):.2f}",
                "co2_priority": f"{random.uniform(0.2, 0.9):.2f}",
                "emergency": "true" if service_level == "emergency" else "false",
                "otp_code": f"{random.randint(100000, 999999)}",
                "temp_contact": f"+91{random.randint(6000000000, 6999999999)}",
                "masked_phone": "",
                "latitude": f"{lat:.6f}",
                "longitude": f"{lon:.6f}",
                "created_at": now,
            }
        )
    return orders


@app.route("/orders", methods=["GET", "POST"])
def orders():
    if request.method == "GET":
        return jsonify({"orders": read_orders()})

    payload = request.get_json(silent=True) or {}

    if "orders" in payload:
        incoming = payload.get("orders", [])
        orders_to_add = []
        for item in incoming:
            if "latitude" not in item or "longitude" not in item:
                continue
            orders_to_add.append(
                {
                    "order_id": item.get("order_id", f"ORD-{random.randint(100000, 999999)}"),
                    "phone": item.get("phone", ""),
                    "address": item.get("address", ""),
                    "service_level": item.get("service_level", "standard"),
                    "time_window": item.get("time_window", "any"),
                    "package_size": f"{float(item.get('package_size', 1.0)):.2f}",
                    "fragility": f"{float(item.get('fragility', 0.2)):.2f}",
                    "co2_priority": f"{float(item.get('co2_priority', 0.5)):.2f}",
                    "emergency": "true" if item.get("emergency", False) else "false",
                    "otp_code": str(item.get("otp_code", random.randint(100000, 999999))),
                    "temp_contact": item.get("temp_contact", f"+91{random.randint(6000000000, 6999999999)}"),
                    "masked_phone": "",
                    "latitude": f"{float(item['latitude']):.6f}",
                    "longitude": f"{float(item['longitude']):.6f}",
                    "created_at": datetime.utcnow().isoformat(),
                }
            )
        write_orders(orders_to_add)
        return jsonify({"added": len(orders_to_add)})

    count = int(payload.get("count", 10))
    center_lat = float(payload.get("center_lat", 37.7749))
    center_lon = float(payload.get("center_lon", -122.4194))
    spread = float(payload.get("spread", 0.03))

    simulated = simulate_orders(count, (center_lat, center_lon), spread)
    write_orders(simulated)
    return jsonify({"added": len(simulated)})


@app.route("/optimize", methods=["POST"])
def optimize():
    orders = read_orders()
    if not orders:
        return jsonify({"error": "No orders available"}), 400

    payload = request.get_json(silent=True) or {}
    k = int(payload.get("clusters", payload.get("drivers", 3)))
    premium_slots = int(payload.get("premium_slots", 0))

    result = build_routes(orders, k, premium_slots)
    save_latest_routes(result)
    return jsonify(result)


@app.route("/routes/latest", methods=["GET"])
def routes_latest():
    clusters = fetch_latest_clusters()
    if clusters:
        return jsonify({"clusters": clusters})
    cached = load_latest_routes()
    return jsonify({"clusters": cached.get("clusters", [])})


if __name__ == "__main__":
    ensure_orders_file()
    app.run(host="0.0.0.0", port=5000, debug=True)

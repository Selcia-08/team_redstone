import { useState } from "react";
import MetricCard from "../components/MetricCard";
import OrderTable from "../components/OrderTable";
import RouteMap from "../components/RouteMap";

function ControlDashboard({ orders, metrics, clusters, onSimulate, onAddOrder, onOptimize }) {
  const [sim, setSim] = useState({
    count: 20,
    center_lat: 37.7749,
    center_lon: -122.4194,
    spread: 0.03,
  });
  const [order, setOrder] = useState({
    latitude: 37.78,
    longitude: -122.412,
    phone: "",
    address: "",
    service_level: "standard",
    time_window: "any",
    package_size: 1.0,
    fragility: 0.2,
    co2_priority: 0.5,
    emergency: false,
  });
  const [clusterCount, setClusterCount] = useState(3);
  const [premiumSlots, setPremiumSlots] = useState(12);
  const [message, setMessage] = useState("");

  const distanceSaved = Math.max(0, (metrics.total_baseline_km || 0) - (metrics.total_distance_km || 0));
  const efficiencyGain = metrics.total_baseline_km
    ? ((distanceSaved / metrics.total_baseline_km) * 100).toFixed(1)
    : "0.0";
  const co2PerKm = metrics.total_distance_km
    ? (metrics.total_co2_saved_kg / metrics.total_distance_km).toFixed(3)
    : "0.000";
  const costSavings = (distanceSaved * 8).toFixed(1);
  const greenScore = Math.min(100, Math.round((metrics.total_co2_saved_kg || 0) * 10));

  const handleOptimize = async () => {
    const result = await onOptimize({ clusters: clusterCount, premium_slots: premiumSlots });
    if (result?.error) {
      setMessage(result.error);
    } else {
      setMessage("Optimization completed.");
    }
  };

  return (
    <div className="content-stack">
      <section className="hero-card">
        <div>
          <h3>Control Dashboard</h3>
          <p>Ingest orders, cluster stops, and push optimized routes in seconds.</p>
        </div>
        <div className="hero-metrics">
          <MetricCard label="Total Distance" value={`${metrics.total_distance_km} km`} />
          <MetricCard label="Baseline" value={`${metrics.total_baseline_km} km`} />
          <MetricCard label="CO₂ Saved" value={`${metrics.total_co2_saved_kg} kg`} />
          <MetricCard label="Active Drivers" value={metrics.activeDrivers} />
          <MetricCard label="Premium Used" value={metrics.premium_allocated || 0} />
          <MetricCard label="Premium Overflow" value={metrics.premium_overflow || 0} />
        </div>
      </section>

      <section className="grid three">
        <div className="glass-card">
          <h4>Simulate Orders</h4>
          <div className="form-row">
            <label>Count</label>
            <input
              type="number"
              value={sim.count}
              onChange={(event) => setSim({ ...sim, count: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Center Latitude</label>
            <input
              type="number"
              step="0.0001"
              value={sim.center_lat}
              onChange={(event) => setSim({ ...sim, center_lat: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Center Longitude</label>
            <input
              type="number"
              step="0.0001"
              value={sim.center_lon}
              onChange={(event) => setSim({ ...sim, center_lon: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Spread</label>
            <input
              type="number"
              step="0.001"
              value={sim.spread}
              onChange={(event) => setSim({ ...sim, spread: Number(event.target.value) })}
            />
          </div>
          <button className="primary" onClick={() => onSimulate(sim)}>
            Generate Orders
          </button>
        </div>

        <div className="glass-card">
          <h4>New Order</h4>
          <div className="form-row">
            <label>Latitude</label>
            <input
              type="number"
              step="0.0001"
              value={order.latitude}
              onChange={(event) => setOrder({ ...order, latitude: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Longitude</label>
            <input
              type="number"
              step="0.0001"
              value={order.longitude}
              onChange={(event) => setOrder({ ...order, longitude: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Phone</label>
            <input
              type="text"
              value={order.phone}
              onChange={(event) => setOrder({ ...order, phone: event.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Address</label>
            <input
              type="text"
              value={order.address}
              onChange={(event) => setOrder({ ...order, address: event.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Service Level</label>
            <select
              value={order.service_level}
              onChange={(event) =>
                setOrder({ ...order, service_level: event.target.value, emergency: event.target.value === "emergency" })
              }
            >
              <option value="standard">Standard</option>
              <option value="premium">Premium</option>
              <option value="emergency">Emergency</option>
            </select>
          </div>
          <div className="form-row">
            <label>Time Window</label>
            <select
              value={order.time_window}
              onChange={(event) => setOrder({ ...order, time_window: event.target.value })}
            >
              <option value="any">Any</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </div>
          <div className="form-row">
            <label>Package Size</label>
            <input
              type="number"
              step="0.1"
              value={order.package_size}
              onChange={(event) => setOrder({ ...order, package_size: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>Fragility</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.1"
              value={order.fragility}
              onChange={(event) => setOrder({ ...order, fragility: Number(event.target.value) })}
            />
          </div>
          <div className="form-row">
            <label>CO₂ Priority</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.1"
              value={order.co2_priority}
              onChange={(event) => setOrder({ ...order, co2_priority: Number(event.target.value) })}
            />
          </div>
          <button onClick={() => onAddOrder(order)}>Add Order</button>
        </div>

        <div className="glass-card">
          <h4>Optimize</h4>
          <div className="form-row">
            <label>Drivers / Clusters</label>
            <input
              type="number"
              min="1"
              max="12"
              value={clusterCount}
              onChange={(event) => setClusterCount(Number(event.target.value))}
            />
          </div>
          <div className="form-row">
            <label>Premium Slots (per day)</label>
            <input
              type="number"
              min="0"
              value={premiumSlots}
              onChange={(event) => setPremiumSlots(Number(event.target.value))}
            />
          </div>
          <button className="primary" onClick={handleOptimize}>
            Run Optimization
          </button>
          {message && <p className="status-message">{message}</p>}
          <div className="stacked-metrics">
            <MetricCard label="Orders" value={metrics.ordersCount} />
            <MetricCard label="CO₂ Saved" value={`${metrics.total_co2_saved_kg} kg`} />
          </div>
          <div className="stacked-metrics">
            <MetricCard label="Distance Saved" value={`${distanceSaved.toFixed(2)} km`} />
            <MetricCard label="Efficiency Gain" value={`${efficiencyGain}%`} />
            <MetricCard label="CO₂ per km" value={`${co2PerKm} kg`} />
            <MetricCard label="Cost Savings" value={`₹${costSavings}`} />
            <MetricCard label="Green Score" value={greenScore} />
          </div>
        </div>
      </section>

      <section className="grid split">
        <div className="glass-card">
          <h4>Order Manifest</h4>
          <OrderTable orders={orders} />
        </div>
        <div className="glass-card">
          <h4>Optimized Route Map</h4>
          <RouteMap clusters={clusters} />
        </div>
      </section>
    </div>
  );
}

export default ControlDashboard;

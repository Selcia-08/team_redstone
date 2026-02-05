import { useEffect, useMemo, useState } from "react";
import RouteMap from "../components/RouteMap";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

function CustomerTracking({ clusters }) {
  const [selectedOrder, setSelectedOrder] = useState("");
  const [instructions, setInstructions] = useState("");
  const [timeWindow, setTimeWindow] = useState("any");
  const [rating, setRating] = useState("");
  const [remoteClusters, setRemoteClusters] = useState([]);

  useEffect(() => {
    if (clusters.length) {
      setRemoteClusters(clusters);
      return;
    }
    fetch(`${API_BASE}/routes/latest`)
      .then((res) => res.json())
      .then((data) => setRemoteClusters(data.clusters || []))
      .catch(() => setRemoteClusters([]));
  }, [clusters]);

  const allStops = useMemo(
    () =>
      remoteClusters
        .flatMap((cluster) => cluster.route || [])
        .map((stop) => ({ ...stop, driver_id: cluster.driver_id })),
    [remoteClusters]
  );

  const activeStop = useMemo(() => {
    if (!selectedOrder && allStops.length) return allStops[0];
    return allStops.find((stop) => stop.order_id === selectedOrder) || null;
  }, [allStops, selectedOrder]);

  const driverCluster = useMemo(() => {
    if (!activeStop) return null;
    return remoteClusters.find((cluster) => cluster.driver_id === activeStop.driver_id) || null;
  }, [remoteClusters, activeStop]);

  const livePosition = useMemo(() => {
    if (!driverCluster || !driverCluster.route_path || !driverCluster.route_path.length) return null;
    const last = driverCluster.route_path[Math.min(driverCluster.route_path.length - 1, 5)];
    return { lat: last[0], lon: last[1] };
  }, [driverCluster]);

  const stopsRemaining = useMemo(() => {
    if (!driverCluster?.route?.length || !activeStop) return 0;
    const index = driverCluster.route.findIndex((stop) => stop.order_id === activeStop.order_id);
    return index >= 0 ? driverCluster.route.length - index - 1 : driverCluster.route.length;
  }, [driverCluster, activeStop]);

  const etaMinutes = useMemo(() => {
    if (!driverCluster?.route?.length || !activeStop) return "--";
    const base = Math.max(5, stopsRemaining * 6);
    return `${base} min`;
  }, [driverCluster, activeStop, stopsRemaining]);

  const status = useMemo(() => {
    if (!activeStop) return "Awaiting";
    if (stopsRemaining === 0) return "Arriving";
    return "En route";
  }, [activeStop, stopsRemaining]);

  return (
    <div className="content-stack">
      {!remoteClusters.length ? (
        <div className="glass-card">
          <h4>No delivery routes yet</h4>
          <p className="muted">
            Run optimization in the Control dashboard to generate driver routes. Customer tracking will
            appear after routes are assigned.
          </p>
        </div>
      ) : null}
      <section className="hero-card">
        <div>
          <h3>Customer Tracking</h3>
          <p>Track your delivery within the last 500 meters and contact the driver if needed.</p>
        </div>
        <div className="hero-metrics">
          <div className="metric-card">
            <span>Status</span>
            <strong>{status}</strong>
          </div>
          <div className="metric-card">
            <span>Distance</span>
            <strong>~500 m</strong>
          </div>
          <div className="metric-card">
            <span>Driver</span>
            <strong>{activeStop ? `Driver ${activeStop.driver_id}` : "--"}</strong>
          </div>
          <div className="metric-card">
            <span>ETA</span>
            <strong>{etaMinutes}</strong>
          </div>
        </div>
      </section>

      <section className="glass-card">
        <h4>Select Order</h4>
        <select value={selectedOrder} onChange={(event) => setSelectedOrder(event.target.value)}>
          {allStops.length ? (
            allStops.map((stop) => (
              <option key={stop.order_id} value={stop.order_id}>
                {stop.order_id} · {stop.address}
              </option>
            ))
          ) : (
            <option value="">No orders available</option>
          )}
        </select>
      </section>

      {activeStop ? (
        <section className="grid split">
          <div className="glass-card">
            <h4>Delivery Details</h4>
            <div className="route-list">
              <div>Order ID: {activeStop.order_id}</div>
              <div>Address: {activeStop.address || "--"}</div>
              <div>Service Level: {activeStop.service_level || "standard"}</div>
              <div>Time Window: {activeStop.time_window || "any"}</div>
              <div>OTP (Customer): {activeStop.otp_code || "--"}</div>
            </div>
            <p className="muted">Share the OTP with the driver at delivery.</p>
            {driverCluster ? (
              <a
                className="link-button"
                href={`https://www.google.com/maps/dir/?api=1&destination=${activeStop.latitude},${activeStop.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Google Maps
              </a>
            ) : null}
          </div>
          <div className="glass-card">
            <h4>Live Map (within 500m)</h4>
            <RouteMap clusters={driverCluster ? [driverCluster] : []} livePosition={livePosition} />
          </div>
        </section>
      ) : (
        <div className="glass-card">No tracking data yet.</div>
      )}

      {activeStop ? (
        <section className="grid split">
          <div className="glass-card">
            <h4>Contact & Safety</h4>
            <div className="route-list">
              <div>Temporary Driver Contact: {activeStop.temp_contact || "--"}</div>
              <div>Masked Customer Phone: {activeStop.masked_phone || "--"}</div>
              <div>Delivery Status: {status}</div>
            </div>
            <div className="badge-row">
              <span>Stops Remaining: {stopsRemaining}</span>
              <span>ETA: {etaMinutes}</span>
              {activeStop.emergency ? <span className="alert">Emergency</span> : null}
            </div>
          </div>
          <div className="glass-card">
            <h4>Preferences</h4>
            <div className="form-row">
              <label>Delivery Instructions</label>
              <input
                type="text"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Leave at gate, call on arrival"
              />
            </div>
            <div className="form-row">
              <label>Preferred Time Window</label>
              <select value={timeWindow} onChange={(event) => setTimeWindow(event.target.value)}>
                <option value="any">Any</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
              </select>
            </div>
            <button className="primary">Save Preferences</button>
          </div>
        </section>
      ) : null}

      {activeStop ? (
        <section className="glass-card">
          <h4>Delivery Proof & Rating</h4>
          <div className="route-list">
            <div>OTP Verified: Pending</div>
            <div>Estimated Arrival: {etaMinutes}</div>
          </div>
          <div className="form-row">
            <label>Rate Delivery</label>
            <select value={rating} onChange={(event) => setRating(event.target.value)}>
              <option value="">Select rating</option>
              <option value="5">5 - Excellent</option>
              <option value="4">4 - Good</option>
              <option value="3">3 - Average</option>
              <option value="2">2 - Poor</option>
              <option value="1">1 - Bad</option>
            </select>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default CustomerTracking;

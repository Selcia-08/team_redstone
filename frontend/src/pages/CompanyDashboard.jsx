import MetricCard from "../components/MetricCard";
import RouteMap from "../components/RouteMap";

function CompanyDashboard({ clusters, metrics }) {
  return (
    <div className="content-stack">
      <section className="hero-card">
        <div>
          <h3>Company Dashboard</h3>
          <p>Strategic view of delivery efficiency, sustainability, and driver health.</p>
        </div>
        <div className="hero-metrics">
          <MetricCard label="Total Distance" value={`${metrics.total_distance_km} km`} />
          <MetricCard label="Baseline Distance" value={`${metrics.total_baseline_km} km`} />
          <MetricCard label="CO₂ Saved" value={`${metrics.total_co2_saved_kg} kg`} />
          <MetricCard label="Active Drivers" value={metrics.activeDrivers} />
        </div>
      </section>

      <section className="grid split">
        <div className="glass-card">
          <h4>Cluster Overview</h4>
          <div className="cluster-grid">
            {clusters.map((cluster) => (
              <div key={cluster.cluster_id} className="cluster-card">
                <div>
                  <strong>Driver {cluster.driver_id}</strong>
                  <p>Orders: {cluster.order_ids.length}</p>
                </div>
                <div>
                  <span>{cluster.distance_km} km</span>
                  <span>{cluster.co2_saved_kg} kg CO₂</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <h4>Insights</h4>
          <div className="insight-list">
            <div>
              <span>Estimated On-time Rate</span>
              <strong>94%</strong>
            </div>
            <div>
              <span>High Priority Stops</span>
              <strong>8</strong>
            </div>
            <div>
              <span>Average Driver Rating</span>
              <strong>
                {clusters.length
                  ? (clusters.reduce((sum, cluster) => sum + cluster.rating, 0) / clusters.length).toFixed(1)
                  : "--"}
              </strong>
            </div>
            <div>
              <span>Efficiency Gain</span>
              <strong>
                {metrics.total_baseline_km
                  ? `${(
                      ((metrics.total_baseline_km - metrics.total_distance_km) / metrics.total_baseline_km) * 100
                    ).toFixed(1)}%`
                  : "--"}
              </strong>
            </div>
            <div>
              <span>Premium Allocated</span>
              <strong>{metrics.premium_allocated || 0}</strong>
            </div>
            <div>
              <span>Premium Overflow</span>
              <strong>{metrics.premium_overflow || 0}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="glass-card">
        <h4>Network Route Map</h4>
        <RouteMap clusters={clusters} />
      </section>
    </div>
  );
}

export default CompanyDashboard;

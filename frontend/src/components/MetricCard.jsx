function MetricCard({ label, value, accent }) {
  return (
    <div className="metric-card" style={{ borderColor: accent || "transparent" }}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default MetricCard;

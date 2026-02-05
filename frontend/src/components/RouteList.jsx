function RouteList({ route = [] }) {
  if (!route.length) {
    return <p className="muted">No route available.</p>;
  }

  return (
    <div className="route-list">
      {route.map((stop, index) => (
        <div key={`${stop.order_id}-${index}`}>
          <strong>{index + 1}.</strong> {stop.order_id} — {stop.address || ""}
          <div className="route-meta">
            <span>{stop.service_level || "standard"}</span>
            {stop.emergency ? <span className="alert">Emergency</span> : null}
            {stop.service_level === "premium" ? (
              <span className={stop.premium_allocated ? "ok" : "alert"}>
                {stop.premium_allocated ? "Premium Slot" : "Premium Overflow"}
              </span>
            ) : null}
            <span>CO₂: {stop.co2_priority ?? "--"}</span>
            <span>Priority: {stop.priority_score ?? "--"}</span>
            <span>Window: {stop.time_window || "any"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default RouteList;

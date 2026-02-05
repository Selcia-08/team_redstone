import { MapContainer, TileLayer, Polyline, CircleMarker, Popup } from "react-leaflet";
import { latLngBounds } from "leaflet";

const palette = ["#4c6fff", "#ff8f5a", "#14b8a6", "#f97316", "#6366f1", "#ef4444", "#10b981"];

function RouteMap({ clusters = [], livePosition }) {
  const points = clusters.flatMap((cluster) => cluster.route || []);
  const bounds = points.length
    ? latLngBounds(points.map((point) => [point.latitude, point.longitude]))
    : null;

  return (
    <div className="map-shell">
      <MapContainer
        center={[37.7749, -122.4194]}
        zoom={12}
        bounds={bounds || undefined}
        className="map"
        scrollWheelZoom
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {clusters.map((cluster, index) => {
          const color = palette[index % palette.length];
          const route = cluster.route || [];
          if (!route.length) return null;
          const polyline = (cluster.route_path && cluster.route_path.length)
            ? cluster.route_path
            : route.map((point) => [point.latitude, point.longitude]);
          return (
            <div key={cluster.cluster_id}>
              <Polyline positions={polyline} pathOptions={{ color, weight: 4 }} />
              {route.map((point, idx) => (
                <CircleMarker
                  key={`${cluster.cluster_id}-${point.order_id}-${idx}`}
                  center={[point.latitude, point.longitude]}
                  radius={6}
                  pathOptions={{ color, fillColor: color, fillOpacity: 0.9 }}
                >
                  <Popup>
                    <div className="map-popup">
                      <strong>{point.order_id}</strong>
                      <div>{point.address || ""}</div>
                      <div>{point.phone || ""}</div>
                      <div>Stop {idx + 1}</div>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </div>
          );
        })}
        {livePosition && (
          <CircleMarker
            center={[livePosition.lat, livePosition.lon]}
            radius={8}
            pathOptions={{ color: "#111", fillColor: "#14f195", fillOpacity: 0.95 }}
          >
            <Popup>
              <div className="map-popup">
                <strong>Live Driver</strong>
                <div>Tracking enabled</div>
              </div>
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}

export default RouteMap;

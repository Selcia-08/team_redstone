import { useEffect, useMemo, useState } from "react";
import MetricCard from "../components/MetricCard";
import RouteList from "../components/RouteList";
import RouteMap from "../components/RouteMap";

function DriverDashboard({ clusters }) {
  const [selectedDriver, setSelectedDriver] = useState("0");

  const driverOptions = useMemo(
    () => clusters.map((cluster) => ({ id: cluster.driver_id, label: `Driver ${cluster.driver_id}` })),
    [clusters]
  );

  useEffect(() => {
    if (driverOptions.length && !driverOptions.find((option) => option.id === Number(selectedDriver))) {
      setSelectedDriver(String(driverOptions[0].id));
    }
  }, [driverOptions, selectedDriver]);

  const activeCluster = useMemo(() => {
    const id = Number(selectedDriver || driverOptions[0]?.id);
    return clusters.find((cluster) => cluster.driver_id === id) || clusters[0];
  }, [clusters, selectedDriver, driverOptions]);

  const routePath = useMemo(() => {
    if (!activeCluster) return [];
    if (activeCluster.route_path && activeCluster.route_path.length) {
      return activeCluster.route_path;
    }
    return (activeCluster.route || []).map((point) => [point.latitude, point.longitude]);
  }, [activeCluster]);

  const [liveIndex, setLiveIndex] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [journeyStarted, setJourneyStarted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [otpInput, setOtpInput] = useState("");
  const [otpStatus, setOtpStatus] = useState("");
  const [journeyScores, setJourneyScores] = useState(null);

  useEffect(() => {
    setLiveIndex(0);
    setCurrentStopIndex(0);
    setOtpInput("");
    setOtpStatus("");
    const stored = localStorage.getItem(`pr_driver_scores_${selectedDriver}`);
    setJourneyScores(stored ? JSON.parse(stored) : null);
  }, [activeCluster]);

  useEffect(() => {
    if (!tracking || routePath.length < 2) return undefined;
    const timer = setInterval(() => {
      setLiveIndex((prev) => (prev + 1) % routePath.length);
    }, 1200);
    return () => clearInterval(timer);
  }, [tracking, routePath]);

  useEffect(() => {
    if (!journeyStarted || !voiceEnabled || !activeCluster) return;
    if (!("speechSynthesis" in window)) return;
    const nextStops = (activeCluster.route || [])
      .slice(0, 3)
      .map((stop, index) => `Stop ${index + 1}: ${stop.address || stop.order_id}`)
      .join(", ");
    const message = new SpeechSynthesisUtterance(
      `Journey started. Your optimized route is ready. ${nextStops}. Drive safe.`
    );
    message.rate = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(message);
  }, [journeyStarted, voiceEnabled, activeCluster]);

  const livePosition = routePath.length
    ? { lat: routePath[liveIndex][0], lon: routePath[liveIndex][1] }
    : null;

  const currentStop = activeCluster?.route?.[currentStopIndex];
  const hasNextStop = activeCluster?.route && currentStopIndex < activeCluster.route.length - 1;

  return (
    <div className="content-stack">
      <section className="hero-card">
        <div>
          <h3>Driver Dashboard</h3>
          <p>Every driver sees a personalized, optimized route with live metrics.</p>
        </div>
        <div className="driver-select">
          <label>Driver</label>
          <select value={selectedDriver} onChange={(event) => setSelectedDriver(event.target.value)}>
            {driverOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {activeCluster ? (
        <section className="grid split">
          <div className="glass-card">
            <h4>Driver Metrics</h4>
            <div className="metric-grid">
              <MetricCard label="Distance" value={`${activeCluster.distance_km} km`} />
              <MetricCard label="CO₂ Saved" value={`${activeCluster.co2_saved_kg} kg`} />
              <MetricCard label="Rating" value={activeCluster.rating} />
              <MetricCard label="Streak" value={`${activeCluster.streak_days} days`} />
            </div>
            <div className="badge-row">
              <span>On-time: 96%</span>
              <span>Breaks: 1</span>
              <span>Priority Stops: 2</span>
            </div>
            <div className="toggle-row">
              <button
                className={journeyStarted ? "ghost" : "primary"}
                onClick={() => {
                  setJourneyStarted((prev) => !prev);
                  setTracking((prev) => !prev);
                }}
              >
                {journeyStarted ? "Pause Journey" : "Start Journey"}
              </button>
              <label className="voice-toggle">
                <input
                  type="checkbox"
                  checked={voiceEnabled}
                  onChange={(event) => setVoiceEnabled(event.target.checked)}
                />
                AI Voice
              </label>
            </div>
          </div>
          <div className="glass-card">
            <h4>Route Map</h4>
            <RouteMap clusters={[activeCluster]} livePosition={livePosition} />
            <a
              className="link-button"
              href={`https://www.google.com/maps/dir/?api=1&origin=${activeCluster.route?.[0]?.latitude || ""},${
                activeCluster.route?.[0]?.longitude || ""
              }&destination=${activeCluster.route?.[activeCluster.route.length - 1]?.latitude || ""},${
                activeCluster.route?.[activeCluster.route.length - 1]?.longitude || ""
              }&waypoints=${(activeCluster.route || [])
                .slice(1, -1)
                .map((stop) => `${stop.latitude},${stop.longitude}`)
                .join("|")}`}
              target="_blank"
              rel="noreferrer"
            >
              Open Full Route in Google Maps
            </a>
            {currentStop ? (
              <a
                className="link-button"
                href={`https://www.google.com/maps/dir/?api=1&destination=${currentStop.latitude},${currentStop.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                Navigate to Current Stop
              </a>
            ) : null}
          </div>
          <div className="glass-card">
            <h4>Route Plan</h4>
            <RouteList route={activeCluster.route} />
          </div>
          <div className="glass-card">
            <h4>Journey Scores</h4>
            {journeyScores ? (
              <div className="metric-grid">
                <MetricCard label="Session Score" value={journeyScores.session} />
                <MetricCard label="Safety Score" value={journeyScores.safety} />
                <MetricCard label="ETA Accuracy" value={journeyScores.eta} />
                <MetricCard label="Efficiency" value={journeyScores.efficiency} />
                <MetricCard label="Service Quality" value={journeyScores.quality} />
              </div>
            ) : (
              <p className="muted">Verify OTP to generate delivery scores.</p>
            )}
          </div>
          <div className="glass-card">
            <h4>Customer OTP Verification</h4>
            {currentStop ? (
              <div className="otp-panel">
                <div className="route-list">
                  <div>Current Stop: {currentStop.order_id}</div>
                  <div>OTP: {currentStop.otp_code || "--"}</div>
                </div>
                <div className="form-row">
                  <label>Enter OTP</label>
                  <input
                    type="text"
                    value={otpInput}
                    onChange={(event) => setOtpInput(event.target.value)}
                    placeholder="Enter OTP"
                  />
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    if (otpInput && otpInput === String(currentStop.otp_code || "")) {
                      setOtpStatus("verified");
                      const newScores = {
                        session: Math.floor(85 + Math.random() * 10),
                        safety: Math.floor(90 + Math.random() * 8),
                        eta: `+${Math.floor(1 + Math.random() * 4)} min`,
                        efficiency: ["A", "A+", "B+"][Math.floor(Math.random() * 3)],
                        quality: Math.floor(88 + Math.random() * 10),
                      };
                      setJourneyScores(newScores);
                      localStorage.setItem(
                        `pr_driver_scores_${selectedDriver}`,
                        JSON.stringify(newScores)
                      );
                      if (hasNextStop) {
                        setCurrentStopIndex((prev) => prev + 1);
                        setOtpInput("");
                      }
                    } else {
                      setOtpStatus("invalid");
                    }
                  }}
                >
                  Verify & Go Next
                </button>
                {otpStatus === "verified" ? (
                  <p className="status-success">OTP verified. Next stop updated.</p>
                ) : null}
                {otpStatus === "invalid" ? (
                  <p className="status-error">Invalid OTP. Try again.</p>
                ) : null}
              </div>
            ) : (
              <p className="muted">No stops available.</p>
            )}
          </div>
        </section>
      ) : (
        <div className="glass-card">
          <p className="muted">No driver routes yet. Run optimization from Control Dashboard.</p>
        </div>
      )}
    </div>
  );
}

export default DriverDashboard;

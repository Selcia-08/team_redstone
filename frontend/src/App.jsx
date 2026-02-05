import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import ControlDashboard from "./pages/ControlDashboard";
import DriverDashboard from "./pages/DriverDashboard";
import CompanyDashboard from "./pages/CompanyDashboard";
import Login from "./pages/Login";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

const emptyTotals = {
  total_distance_km: 0,
  total_baseline_km: 0,
  total_co2_saved_kg: 0,
  premium_requested: 0,
  premium_allocated: 0,
  premium_overflow: 0,
};

function App() {
  const navigate = useNavigate();
  const [health, setHealth] = useState("checking");
  const [orders, setOrders] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [totals, setTotals] = useState(emptyTotals);
  const [activeDrivers, setActiveDrivers] = useState(0);
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("pr_user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loginTarget, setLoginTarget] = useState(null);

  const metrics = useMemo(
    () => ({
      ...totals,
      activeDrivers,
      ordersCount: orders.length,
    }),
    [totals, activeDrivers, orders.length]
  );

  const fetchOrders = async () => {
    const res = await fetch(`${API_BASE}/orders`);
    const data = await res.json();
    setOrders(data.orders || []);
  };

  const fetchLatestRoutes = async () => {
    try {
      const res = await fetch(`${API_BASE}/routes/latest`);
      const data = await res.json();
      if (data.clusters && data.clusters.length) {
        setClusters(data.clusters);
      }
    } catch (error) {
      // ignore
    }
  };

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) throw new Error("offline");
      setHealth("online");
    } catch (error) {
      setHealth("offline");
    }
  };

  const simulateOrders = async (payload) => {
    await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await fetchOrders();
  };

  const addOrder = async (payload) => {
    await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orders: [payload] }),
    });
    await fetchOrders();
  };

  const optimize = async (payload) => {
    const clustersCount = payload?.clusters ?? 3;
    const premiumSlots = payload?.premium_slots ?? 0;
    const res = await fetch(`${API_BASE}/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clusters: clustersCount, premium_slots: premiumSlots }),
    });
    const data = await res.json();
    if (data.error) {
      return { error: data.error };
    }
    setClusters(data.clusters || []);
    setTotals({
      total_distance_km: data.total_distance_km,
      total_baseline_km: data.total_baseline_km,
      total_co2_saved_kg: data.total_co2_saved_kg,
      premium_requested: data.premium_requested || 0,
      premium_allocated: data.premium_allocated || 0,
      premium_overflow: data.premium_overflow || 0,
    });
    setActiveDrivers(data.clusters ? data.clusters.length : 0);
    return { ok: true };
  };

  useEffect(() => {
    checkHealth();
    fetchOrders();
    fetchLatestRoutes();
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem("pr_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("pr_user");
    }
  }, [user]);

  const handleLogin = (payload) => {
    const normalized = {
      ...payload,
      role: (payload.role || "control").toLowerCase(),
    };
    setUser(normalized);
    setLoginTarget(normalized.role);
  };

  const handleLogout = () => {
    setUser(null);
    navigate("/login");
  };

  const isAllowed = (role) => !role || user?.role === role;

  useEffect(() => {
    if (loginTarget) {
      navigate(`/${loginTarget}`);
      setLoginTarget(null);
    }
  }, [loginTarget, navigate]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">PR</div>
          <div>
            <h1>PulseRoute AI</h1>
            <p>Delivery Command Center</p>
          </div>
        </div>
        <nav className="nav">
          {user?.role !== "driver" && (
            <NavLink to="/control" className="nav-link">
              Control Dashboard
            </NavLink>
          )}
          {user?.role !== "company" && (
            <NavLink to="/driver" className="nav-link">
              Driver Dashboard
            </NavLink>
          )}
          {user?.role !== "driver" && (
            <NavLink to="/company" className="nav-link">
              Company Dashboard
            </NavLink>
          )}
        </nav>
        <div className={`status-chip ${health}`}>
          <span /> Backend: {health}
        </div>
        {user ? <div className="role-chip">Role: {user.role}</div> : null}
        {user ? (
          <button className="ghost" onClick={handleLogout}>
            Sign out
          </button>
        ) : null}
      </header>

      <main className="main">
        <section className="topbar">
          <div>
            <h2>Operational Pulse</h2>
            <p>Live clustering, optimization, and driver orchestration.</p>
          </div>
          <div className="topbar-metrics">
            <div>
              <span>Orders</span>
              <strong>{metrics.ordersCount}</strong>
            </div>
            <div>
              <span>Drivers</span>
              <strong>{metrics.activeDrivers}</strong>
            </div>
            <div>
              <span>CO₂ Saved</span>
              <strong>{metrics.total_co2_saved_kg} kg</strong>
            </div>
          </div>
        </section>

        <Routes>
          <Route path="/login" element={<Login onLogin={handleLogin} />} />
          <Route
            path="/control"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAllowed("control") ? (
                <ControlDashboard
                  orders={orders}
                  metrics={metrics}
                  clusters={clusters}
                  onSimulate={simulateOrders}
                  onAddOrder={addOrder}
                  onOptimize={optimize}
                />
              ) : (
                <Navigate to={`/${user.role}`} />
              )
            }
          />
          <Route
            path="/driver"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAllowed("driver") ? (
                <DriverDashboard clusters={clusters} />
              ) : (
                <Navigate to={`/${user.role}`} />
              )
            }
          />
          <Route
            path="/company"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAllowed("company") ? (
                <CompanyDashboard clusters={clusters} metrics={metrics} />
              ) : (
                <Navigate to={`/${user.role}`} />
              )
            }
          />
          <Route
            path="*"
            element={
              user ? <Navigate to={`/${user.role}`} /> : <Navigate to="/login" />
            }
          />
        </Routes>
      </main>
    </div>
  );
}

export default App;

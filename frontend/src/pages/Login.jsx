import { useState } from "react";

function Login({ onLogin }) {
  const [role, setRole] = useState("control");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    onLogin({
      role,
      name: name || "Operator",
      email,
    });
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark">PR</div>
          <div>
            <h1>PulseRoute AI</h1>
            <p>Secure access to your delivery network</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-row">
            <label>Full Name</label>
            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Work Email</label>
            <input
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Role</label>
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="control">Control Manager</option>
              <option value="driver">Driver</option>
              <option value="company">Company Admin</option>
            </select>
          </div>
          <button className="primary" type="submit">
            Sign in
          </button>
        </form>

        <p className="login-note">Demo login (no password required).</p>
      </div>
    </div>
  );
}

export default Login;

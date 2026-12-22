import { useState } from "react";
import { sendJson } from "./api";
import Icon from "./Icon.jsx";

export default function Auth({ onLogin }) {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function send(path, body) {
    setBusy(true);
    setError("");
    try {
      onLogin((await sendJson("/auth/" + path, "POST", body)).user);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault(); // stop the page from reloading
    send(signup ? "signup" : "login", form);
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <span className="auth-logo"><Icon name="mic" size={28} /></span>
        <h1>VoiceLedger</h1>
        <p>{signup ? "Create your account" : "Sign in to your visit log"}</p>
        {signup && (
          <label>Name<input value={form.name} onChange={set("name")} autoComplete="name" required /></label>
        )}
        <label>Email<input type="email" value={form.email} onChange={set("email")} autoComplete="email" required /></label>
        <label>Password
          <input type="password" value={form.password} onChange={set("password")} minLength={signup ? 8 : undefined}
            autoComplete={signup ? "new-password" : "current-password"} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary wide big" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Sign up" : "Sign in"}
        </button>
        <button type="button" className="link" onClick={() => { setSignup(!signup); setError(""); }}>
          {signup ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
      </form>
    </div>
  );
}

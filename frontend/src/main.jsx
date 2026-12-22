import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Auth from "./Auth.jsx";
import { api } from "./api";
import "./style.css";

// Shows the sign-in page first, then the dashboard
function Root() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api("/auth/me").then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  const logout = () => api("/auth/logout", { method: "POST" }).finally(() => setUser(null));

  if (user === undefined) return <p className="busy">Loading…</p>;
  return user ? <App user={user} onLogout={logout} /> : <Auth onLogin={setUser} />;
}

createRoot(document.getElementById("root")).render(<Root />);
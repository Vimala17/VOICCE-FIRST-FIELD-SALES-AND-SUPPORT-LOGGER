import Icon from "./Icon.jsx";

// Side menu. Slides in on phones, stays open on wide screens (see style.css).
export const PAGES = {
  dashboard: ["dashboard", "Dashboard"],
  new: ["mic", "New Visit"],
  history: ["history", "Visit History"],
  clients: ["clients", "Clients"],
  followups: ["calendar", "Follow-ups"],
  settings: ["settings", "Settings"],
};

// Sound-wave logo: five rounded bars on a dark square
function Logo() {
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
      <rect width="38" height="38" rx="9" fill="#0f172a" />
      <g strokeWidth="3" strokeLinecap="round">
        <path d="M9 16v6" stroke="#3b82f6" />
        <path d="M14 11v16" stroke="#60a5fa" />
        <path d="M19 8v22" stroke="#ffffff" />
        <path d="M24 13v12" stroke="#2dd4bf" />
        <path d="M29 16v6" stroke="#14b8a6" />
      </g>
    </svg>
  );
}

export default function Drawer({ open, page, onGo, onClose, user, onLogout }) {
  return (
    <>
      {open && <div className="shade" onClick={onClose} />}
      <aside className={open ? "drawer open" : "drawer"}>
        <div className="brand">
          <Logo />
          <strong>VoiceLedger</strong>
          <button className="close" onClick={onClose} aria-label="Close menu"><Icon name="close" /></button>
        </div>
        <nav>
          {Object.entries(PAGES).map(([key, [icon, label]]) => (
            <button key={key} className={page === key ? "item on" : "item"} onClick={() => onGo(key)}>
              <Icon name={icon} /> {label}
            </button>
          ))}
        </nav>
        <div className="account">
          <span>Signed in as <strong>{user.name}</strong></span>
          <button onClick={onLogout}>Sign out</button>
        </div>
      </aside>
    </>
  );
}
import { useEffect, useState } from "react";
import { api } from "./api";
import Icon from "./Icon.jsx";
import Recorder from "./Recorder.jsx";
import EntryCard from "./EntryCard.jsx";
import Drawer, { PAGES } from "./Drawer.jsx";

export default function App({ user, onLogout }) {
  const [clients, setClients] = useState([]);
  const [refDate, setRefDate] = useState("");
  const [entries, setEntries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState("dashboard");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [latest, setLatest] = useState([]); // ids from the last recording

  // Load saved data when the page opens (so it survives refresh)
  useEffect(() => {
    Promise.all([api("/config"), api("/entries")])
      .then(([config, saved]) => {
        setClients(config.clients);
        setRefDate(config.reference_date);
        setEntries(saved.entries);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function send(field, value) {
    setBusy(true);
    setError("");
    setRetry("");
    setLatest([]);
    const body = new FormData();
    body.append("reference_date", refDate);
    body.append(field, value);
    try {
      const data = await api("/process", { method: "POST", body });
      setEntries((old) => [...data.entries, ...old]);
      setLatest(data.entries.map((e) => e.id));
    } catch (e) {
      setError(e.message);
      setRetry(e.transcript || "");
    } finally {
      setBusy(false);
    }
  }

  const update = (entry) => setEntries((old) => old.map((e) => (e.id === entry.id ? entry : e)));
  const remove = (id) =>
    api(`/entries/${id}`, { method: "DELETE" })
      .then(() => setEntries((old) => old.filter((e) => e.id !== id)))
      .catch((e) => setError(e.message));

  const go = (next) => {
    setPage(next);
    setSearch("");
    setMenu(false);
  };
  const show = (key) => {
    go("history");
    setFilter(key);
  };

  // Each count is also a filter button
  const filters = {
    all: ["All visits", () => true],
    check: ["To check", (e) => e.flags.length > 0],
    due: ["Follow-ups", (e) => e.follow_up_date !== ""],
    risk: ["At risk", (e) => e.mood === "at_risk"],
  };
  const has = (...texts) => texts.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const visible = entries
    .filter(filters[filter][1])
    .filter((e) => has(e.client_name, e.spoken_name, e.summary, e.transcript));
  const followUps = entries
    .filter((e) => e.follow_up_date)
    .sort((x, y) => x.follow_up_date.localeCompare(y.follow_up_date));
  const card = (e) => <EntryCard key={e.id} entry={e} clients={clients} onChange={update} onDelete={remove} />;
  const dueRow = (e) => (
    <button key={e.id} className="line" onClick={() => { show("all"); setSearch(e.client_name); }}>
      <span>
        <strong>{e.client_name}</strong>
        <small>{e.next_action || "Follow up"}</small>
      </span>
      <b className={e.follow_up_date < refDate ? "late" : ""}>{e.follow_up_date}</b>
    </button>
  );
  const searchBox = (hint) => (
    <input className="search" type="search" placeholder={hint} value={search} onChange={(e) => setSearch(e.target.value)} />
  );

  return (
    <div className="layout">
      <Drawer open={menu} page={page} onGo={go} onClose={() => setMenu(false)} user={user} onLogout={onLogout} />
      <div className="content">
        <header className="bar">
          <button className="burger" onClick={() => setMenu(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
          <h1>{PAGES[page][1]}</h1>
          <span className="date"><Icon name="calendar" size={15} /> {refDate}</span>
        </header>
        <main>
          {error && <p className="error" role="alert">{error}</p>}

          {page === "dashboard" && (
            <>
              <section className="hero">
                <h2>Record a visit in seconds</h2>
                <p>Speak naturally. Get a checked visit log and a follow-up message.</p>
                <button className="big" onClick={() => go("new")}><Icon name="mic" /> Record New Visit</button>
              </section>
              <div className="stats">
                {Object.entries(filters).map(([key, [label, test]]) => (
                  <button key={key} className={`stat f-${key}`} onClick={() => show(key)}>
                    <strong>{entries.filter(test).length}</strong>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <h2>Next follow-ups</h2>
              {followUps.filter((e) => e.follow_up_date >= refDate).slice(0, 3).map(dueRow)}
              {!followUps.some((e) => e.follow_up_date >= refDate) && <p className="empty">No upcoming follow-ups.</p>}
            </>
          )}

          {/* Kept mounted so a recording is not lost when you open another page */}
          <div hidden={page !== "new"}>
            <Recorder busy={busy || !refDate} working={busy} onAudio={(f) => send("audio", f)} onError={setError} />
            {retry && (
              <div className="card">
                <p className="transcript">{retry}</p>
                <button className="primary wide" onClick={() => send("transcript", retry)}>Try again</button>
              </div>
            )}
            {page === "new" && entries.filter((e) => latest.includes(e.id)).map(card)}
          </div>

          {page === "history" && (
            <>
              {searchBox("Search visits, clients or notes")}
              <div className="row tabs">
                {Object.entries(filters).map(([key, [label]]) => (
                  <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}>{label}</button>
                ))}
              </div>
              {!visible.length && <p className="empty">No visits to show.</p>}
              {visible.map(card)}
            </>
          )}

          {page === "clients" && (
            <>
              {searchBox("Search name, company or city")}
              {clients
                .filter((c) => has(c.company, c.contact_person, c.called_as, c.city))
                .map((c) => (
                  <div key={c.client_id} className="line">
                    <span>
                      <strong>{c.company}</strong>
                      <small>{c.contact_person} · {c.city} · {c.preferred_language}</small>
                    </span>
                    <b>{c.client_id}</b>
                  </div>
                ))}
            </>
          )}

          {page === "followups" && (
            <>
              {!followUps.length && <p className="empty">No follow-up dates yet.</p>}
              {followUps.map(dueRow)}
            </>
          )}

          {page === "settings" && (
            <div className="card form">
              <label>Reference date ("today" for the app)
                <input type="date" value={refDate} onChange={(e) => setRefDate(e.target.value)} />
              </label>
              <p><small>Words like "tomorrow" or "next Tuesday" are counted from this date.</small></p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
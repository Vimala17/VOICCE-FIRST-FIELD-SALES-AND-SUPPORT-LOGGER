import { useEffect, useState } from "react";
import { sendJson } from "./api";
import Icon from "./Icon.jsx";

const LANGS = { en: "English", hi: "हिन्दी", te: "తెలుగు" };
const MOODS = { positive: "Positive", neutral: "Neutral", at_risk: "At risk", unclear: "Unclear" };
const initials = (name) => (name || "?").split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const niceDate = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const langCode = (name) => ({ Hindi: "hi", Telugu: "te" })[name] || "en";

export default function EntryCard({ entry, clients, onChange, onDelete }) {
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState(entry);
  const [showText, setShowText] = useState(false);
  const [view, setView] = useState("en");
  const client = clients.find((c) => c.client_id === entry.client_id);
  const [msgLang, setMsgLang] = useState(langCode(client?.preferred_language));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => setForm(entry), [entry]);

  async function run(label, action) {
    setBusy(label);
    setError("");
    try {
      onChange((await action()).entry);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy("");
    }
  }

  const save = async (body) => {
    setView("en");
    if (await run("Saving…", () => sendJson(`/entries/${entry.id}`, "PUT", body))) setEdit(false);
  };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function changeView(lang) {
    if (lang === "en" || (await run("Translating…", () => sendJson(`/entries/${entry.id}/translate`, "POST", { lang }))))
      setView(lang);
  }

  const shown = (view !== "en" && entry.translations?.[view]) || entry;
  const message = entry.messages?.[msgLang];

  return (
    <article className={entry.flags.length ? "card check" : "card"}>
      <header>
        <span className={"avatar " + entry.mood} aria-hidden="true">{initials(entry.client_name)}</span>
        <div className="who">
          <h3>{entry.client_name || "Unknown client"}</h3>
          <small>{client ? client.contact_person + " · " + client.city : "Not in client list"} · {niceDate(entry.visit_date)}</small>
        </div>
        <span className={"mood " + entry.mood}>{MOODS[entry.mood]}</span>
      </header>

      {entry.flags.map((f) => <p key={f} className="flag">{f}</p>)}

      {entry.match_status === "ambiguous" && (
        <div className="choices">
          {entry.candidates.map((id) => {
            const c = clients.find((x) => x.client_id === id);
            return (
              <button key={id} onClick={() => save({ client_id: id })}>
                {c.company} ({c.contact_person})
              </button>
            );
          })}
          <button onClick={() => save({ client_id: "NEW" })}>None of these (new)</button>
        </div>
      )}

      {edit ? (
        <div className="form">
          <label>Client
            <select value={clients.some((c) => c.client_id === form.client_id) ? form.client_id : "NEW"} onChange={set("client_id")}>
              <option value="NEW">New / not in list</option>
              {clients.map((c) => <option key={c.client_id} value={c.client_id}>{c.company} – {c.contact_person}</option>)}
            </select>
          </label>
          {!clients.some((c) => c.client_id === form.client_id) && (
            <label>New client name<input value={form.client_name} onChange={set("client_name")} /></label>
          )}
          <label>Visit date<input type="date" value={form.visit_date} onChange={set("visit_date")} /></label>
          <label>Summary<textarea rows="3" value={form.summary} onChange={set("summary")} /></label>
          <label>Mood
            <select value={form.mood} onChange={set("mood")}>
              {["positive", "neutral", "at_risk", "unclear"].map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label>Concerns (one per line)
            <textarea rows="3" value={form.concerns.join("\n")} onChange={(e) => setForm({ ...form, concerns: e.target.value.split("\n") })} />
          </label>
          <label>Next action<input value={form.next_action} onChange={set("next_action")} /></label>
          <label>Follow-up date<input type="date" value={form.follow_up_date} onChange={set("follow_up_date")} /></label>
          <div className="row">
            <button className="primary" onClick={() => save(form)}>Save</button>
            <button onClick={() => { setForm(entry); setEdit(false); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <div className={entry.follow_up_date ? "due" : "due none"}>
            <span>Follow-up</span>
            <strong>{entry.follow_up_date ? niceDate(entry.follow_up_date) : "No date mentioned"}</strong>
            <p>{shown.next_action || "No next action agreed"}</p>
          </div>
          <p>{shown.summary}</p>
          {[].concat(shown.concerns || []).length > 0 && (
            <ul className="chips">
              {[].concat(shown.concerns).map((c) => <li key={c}>{c}</li>)}
            </ul>
          )}
          <div className="row tabs">
            {Object.entries(LANGS).map(([k, v]) => (
              <button key={k} className={view === k ? "active" : ""} disabled={!!busy} onClick={() => changeView(k)}>{v}</button>
            ))}
          </div>

          <div className="message">
            <div className="row">
              <select value={msgLang} onChange={(e) => { setMsgLang(e.target.value); setCopied(false); }}>
                {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {!message && (
                <button className="primary grow" disabled={!!busy} onClick={() => run("Writing message…", () => sendJson(`/entries/${entry.id}/message`, "POST", { lang: msgLang }))}>
                  <Icon name="send" size={16} /> Draft follow-up
                </button>
              )}
            </div>
            {message && (
              <>
                <p className="draft">{message}</p>
                <button className="primary wide" onClick={() => navigator.clipboard.writeText(message).then(() => setCopied(true), () => setError("Copy failed. Select the text and copy."))}>
                  {copied ? "Copied ✓" : "Copy message"}
                </button>
              </>
            )}
          </div>
          <div className="actions">
            <button onClick={() => setEdit(true)}><Icon name="edit" size={15} /> Edit</button>
            <button onClick={() => setShowText(!showText)}><Icon name="text" size={15} /> {showText ? "Hide" : "Show"} transcript</button>
            <button className="danger" onClick={() => window.confirm("Delete this entry?") && onDelete(entry.id)}><Icon name="trash" size={15} /> Delete</button>
          </div>
          {showText && <p className="transcript">{entry.transcript}</p>}
        </>
      )}
      {busy && <p className="busy">{busy}</p>}
      {error && <p className="error">{error}</p>}
    </article>
  );
}
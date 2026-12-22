# Visit Logger (Track 2: Voice-First Field Sales Logger)

## Run cheyadam (Windows)
Kavalsindi: Python 3.10+ (install lo "Add to PATH" tick cheyandi). Node.js avasaram ledu (UI mundhe build chesanu).

1. Zip extract cheyandi.
2. https://console.groq.com/keys lo free account, API key create cheyandi.
3. VS Code lo `visit-logger` folder open chesi, Terminal lo:

       cd backend
       python -m venv venv
       venv\Scripts\activate
       pip install -r requirements.txt
       copy .env.example .env

4. `.env` file open chesi `GROQ_API_KEY=` tarvata mee key paste chesi save cheyandi.
5. `python app.py`  ->  Chrome lo http://localhost:5000

`activate` error (running scripts is disabled) vasthe, Command Prompt terminal vadandi.

## UI code marchite matrame (Node.js kavali)
    cd frontend
    npm install
    npm run build

## Files - yevaru emi chestaru
| File | Pani |
|---|---|
| backend/app.py | API routes (upload, save, edit, delete) |
| backend/ai.py | Groq calls + AI instructions (voice -> text -> details) |
| backend/rules.py | AI lekunda checks: date calculate, client match, mood, 2 sentence limit |
| backend/db.py | Data save (SQLite; MONGODB_URI isthe MongoDB) |
| backend/data/master.json | Excel nundi 28 clients, 10 products |
| backend/test_rules.py | Rules test: `python test_rules.py` |
| frontend/src/App.jsx | Main screen, history |
| frontend/src/Recorder.jsx | Mic record + file upload |
| frontend/src/EntryCard.jsx | Visit card: edit, transcript, language, follow-up |
| frontend/src/style.css | Design |

## Test cheyalsina 8 audios (meere record cheyandi)
1. "Sharma ji ni kalisanu, cement rate ekkuva antunnaru, next Tuesday call cheyali" -> CL001, 2026-12-29
2. "Sharma ni kalisanu" -> evaru ani adagali
3. Okke audio lo Vivek bhai + Priya madam -> 2 cards
4. "Friday... kaadu, Monday call cheyali" -> 2026-12-28
5. Date cheppakunda -> Follow-up "Not mentioned"
6. Kotha peru "Kumar Traders" -> NEW
7. Silent recording -> friendly message
8. Hindi lo matrame matladandi

## Live link (Render, free)
1. GitHub lo repo create chesi ee folder push cheyandi (.env push avvadu).
2. render.com -> New -> Web Service -> repo select.
3. Root Directory: `backend`
4. Build: `pip install -r requirements.txt`
5. Start: `gunicorn app:app --timeout 120`
6. Environment: `GROQ_API_KEY`, `MONGODB_URI`

Important: Render free lo SQLite data restart ayithe pothundi. MongoDB Atlas free cluster connection string ni `MONGODB_URI` ga pettandi.
Live link ki login ledu, so link telisina evaraina entries chudagalaru. Sample data matrame vadandi.

## One-page summary (submission ki)
Voice debrief -> Whisper transcript -> LLM extracts details -> Python rules verify dates and clients
-> user reviews and edits -> saved history + follow-up draft in English, Hindi or Telugu.
AI handles messy language. Code handles facts. Unclear items are flagged, not guessed.
Built by: <your name>. AI coding tools used: Claude.

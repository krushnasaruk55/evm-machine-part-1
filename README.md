# EVM Voting Machine (simple demo)

A small demo web app that simulates an EVM voting machine — you can cast votes from a web UI, votes are stored in a local SQLite database, and you can export results to an Excel file.

✅ Features

- Cast vote with optional voter name
- Votes stored in `votes.db` (SQLite)
- View all votes in the UI
- Download results as an Excel (.xlsx) file

---

## Requirements

- Node.js (v14+ recommended)
- A command shell — instructions below use Windows PowerShell

## Setup (Windows PowerShell)

Open PowerShell in the project folder and run:

```powershell
npm install
npm start
```

This starts the server on `http://localhost:3000`.

Go to your browser and open `http://localhost:3000` to use the EVM UI.

## API endpoints

 - GET  /api/options  — list voting options (reads candidates from the database)
 - POST /api/candidates — add a new candidate (JSON body: { "label": "Candidate Name" })
- POST /api/vote     — submit a vote, body JSON: { voter_name?, option }
- GET  /api/votes    — fetch all votes in JSON
- GET  /api/export   — download votes.xlsx (Excel) file
 - Candidates are stored in the `candidates` table (new). On first-run default candidates are seeded automatically; use the admin panel in the UI to add more candidates, or POST to `/api/candidates`.
## Data and persistence

- Votes are saved to `votes.db` in the project root. To reset all votes delete `votes.db`.

## Development

- Run `npm run dev` to start with `nodemon` (auto restarts).

---

If you'd like I can:
- Add authentication to restrict who can export the results
- Add csv export or per-option analytics
- Deploy this to a hosting service (Heroku/Azure/GitHub Actions)


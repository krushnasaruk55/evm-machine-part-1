const express = require('express');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');
const XLSX = require('xlsx');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'votes.db');

// Ensure DB file exists
const dbExists = fs.existsSync(DB_FILE);
const db = new sqlite3.Database(DB_FILE);

// Initialize DB
db.serialize(() => {
  if (!dbExists) {
    console.log('Creating votes.db and votes table');
  }
  db.run(
    `CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voter_name TEXT,
      option_chosen TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );
  // candidates table to allow adding candidates from UI
  db.run(
    `CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );

  // seed default candidates if table is empty
  db.get('SELECT COUNT(1) as cnt FROM candidates', (err, row) => {
    if (err) return console.error('Error checking candidates count', err);
    if (!row || row.cnt === 0) {
      const defaults = ['Candidate A', 'Candidate B', 'Candidate C'];
      const stmt = db.prepare('INSERT INTO candidates (label) VALUES (?)');
      defaults.forEach(d => stmt.run(d));
      stmt.finalize();
      console.log('Seeded default candidates');
    }
  });
});

const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Return current candidates from DB
app.get('/api/options', (req, res) => {
  db.all('SELECT id, label FROM candidates ORDER BY id ASC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Could not read candidates' });
    // return id as string for easier use in radio values
    res.json(rows.map(r => ({ id: String(r.id), label: r.label })));
  });
});

// Add a new candidate
app.post('/api/candidates', (req, res) => {
  const { label } = req.body;
  if (!label || !label.trim()) return res.status(400).json({ error: 'label is required' });

  db.run('INSERT INTO candidates (label) VALUES (?)', [label.trim()], function (err) {
    if (err) {
      if (err.message && err.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'Candidate already exists' });
      }
      console.error('DB insert candidate error', err);
      return res.status(500).json({ error: 'Could not add candidate' });
    }
    res.json({ success: true, id: this.lastID, label: label.trim() });
  });
});

app.post('/api/vote', (req, res) => {
  const { voter_name, option } = req.body;
  if (!option) return res.status(400).json({ error: 'option is required' });

  // option may be candidate id (string/number) or label
  const maybeId = parseInt(option, 10);
  const findById = !isNaN(maybeId);

  const lookup = findById
    ? 'SELECT id, label FROM candidates WHERE id = ?'
    : 'SELECT id, label FROM candidates WHERE LOWER(label) = LOWER(?) LIMIT 1';

  db.get(lookup, [option], (err, candidate) => {
    if (err) {
      console.error('DB candidate lookup error', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!candidate) {
      return res.status(400).json({ error: 'Unknown candidate option' });
    }

    db.run(
      'INSERT INTO votes (voter_name, option_chosen) VALUES (?, ?)',
      [voter_name || null, candidate.label],
      function (err2) {
        if (err2) {
          console.error('DB insert error', err2);
          return res.status(500).json({ error: 'Could not save vote' });
        }
        res.json({ success: true, id: this.lastID });
      }
    );
  });
});

app.get('/api/votes', (req, res) => {
  db.all('SELECT id, voter_name, option_chosen, created_at FROM votes ORDER BY id DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB read error' });
    res.json(rows);
  });
});

// Export votes as Excel
app.get('/api/export', (req, res) => {
  db.all('SELECT id, voter_name, option_chosen, created_at FROM votes ORDER BY id ASC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB read error' });

    // Convert rows to worksheet
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Votes');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=votes.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  });
});

// Basic health
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`EVM Voting app listening on http://localhost:${PORT}`);
});

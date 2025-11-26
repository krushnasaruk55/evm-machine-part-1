async function $(s) { return document.querySelector(s); }

const optionsList = document.getElementById('options-list');
const voteForm = document.getElementById('vote-form');
const messageEl = document.getElementById('message');
const candidateForm = document.getElementById('candidate-form');
const candidateMessage = document.getElementById('candidate-message');
const candidatesList = document.getElementById('candidates-list');
const votesTableBody = document.querySelector('#votes-table tbody');
const totalsEl = document.getElementById('totals');

async function fetchOptions() {
  const res = await fetch('/api/options');
  return res.json();
}

async function fetchVotes() {
  const res = await fetch('/api/votes');
  return res.json();
}

function showMessage(txt, success = true) {
  messageEl.textContent = txt;
  messageEl.className = 'message ' + (success ? 'ok' : 'err');
  setTimeout(() => { messageEl.textContent = ''; messageEl.className = 'message'; }, 4000);
}

function renderOptions(options) {
  optionsList.innerHTML = '';
  options.forEach(opt => {
    const id = 'opt-' + opt.id;
    optionsList.insertAdjacentHTML('beforeend', `
      <label class="option" for="${id}">
        <input type="radio" name="option" id="${id}" value="${opt.id}" />
        <div class="label">${opt.label}</div>
      </label>
    `);
  });
}

function renderCandidates(options) {
  if (!candidatesList) return;
  if (!options || options.length === 0) {
    candidatesList.innerHTML = '<div class="muted">(no candidates)</div>';
    return;
  }
  candidatesList.innerHTML = options.map(o => `<div class="cand">${o.label} <span class="id">(#${o.id})</span></div>`).join('');
}

function renderVotes(rows) {
  votesTableBody.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.id}</td><td>${r.voter_name || ''}</td><td>${r.option_chosen}</td><td>${new Date(r.created_at).toLocaleString()}</td>`;
    votesTableBody.appendChild(tr);
  });

  // totals
  const totals = rows.reduce((acc, r) => { acc[r.option_chosen] = (acc[r.option_chosen] || 0) + 1; return acc; }, {});
  totalsEl.innerHTML = '<h3>Totals</h3>' + Object.keys(totals).map(k => `<div>${k}: <strong>${totals[k]}</strong></div>`).join('') || '<div>No votes yet</div>';
}

async function init() {
  const options = await fetchOptions();
  renderOptions(options);
  renderCandidates(options);

  const votes = await fetchVotes();
  renderVotes(votes);
}

voteForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const data = new FormData(voteForm);
  const voter_name = data.get('voter_name')?.trim();
  const option = data.get('option');
  if (!option) return showMessage('Please select an option to vote.', false);

  const res = await fetch('/api/vote', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voter_name, option })
  });

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    return showMessage(json.error || 'Failed to cast vote', false);
  }

  showMessage('Vote recorded — thank you!');
  voteForm.reset();
  const votes = await fetchVotes();
  renderVotes(votes);
});

// Add candidate
if (candidateForm) {
  candidateForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = new FormData(candidateForm);
    const label = data.get('candidate_label')?.trim();
    if (!label) {
      candidateMessage.textContent = 'Please enter a candidate name';
      candidateMessage.className = 'message err';
      return setTimeout(() => { candidateMessage.textContent = ''; candidateMessage.className = 'message'; }, 3000);
    }

    try {
      const r = await fetch('/api/candidates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label }) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        candidateMessage.textContent = j.error || 'Could not add candidate';
        candidateMessage.className = 'message err';
        return setTimeout(() => { candidateMessage.textContent = ''; candidateMessage.className = 'message'; }, 4000);
      }
      candidateMessage.textContent = 'Candidate added';
      candidateMessage.className = 'message ok';
      candidateForm.reset();

      const options = await fetchOptions();
      renderOptions(options);
      renderCandidates(options);

      setTimeout(() => { candidateMessage.textContent = ''; candidateMessage.className = 'message'; }, 3000);
    } catch (err) {
      console.error('Add candidate error', err);
      candidateMessage.textContent = 'Add failed';
      candidateMessage.className = 'message err';
    }
  });
}

document.getElementById('export-btn').addEventListener('click', async () => {
  try {
    const r = await fetch('/api/export');
    if (!r.ok) throw new Error('Export failed');

    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'votes.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error(err);
    showMessage('Could not download export', false);
  }
});

init().catch(err => console.error('Init error', err));

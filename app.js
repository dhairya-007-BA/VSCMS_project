'use strict';

const categories = ['Ceramics', 'Home Décor', 'Apparel', 'Jewellery', 'Paper Goods'];
const limits = [6, 6, 7, 6, 7];
const marketLimit = 32;
const baseline = [5, 6, 4, 5, 7];
const date = 'Lonsdale Quay Holiday Market · Saturday, December 12, 2026';
const seed = [
  ['CC-104', 'Cedar & Clay', 'Handmade ceramic mugs, bowls and planters.', 1, 'Electrical access requested', 'Home Décor', '', 'Pending'],
  ['CC-105', 'North Shore Threads', 'Screen-printed cotton tees and sweatshirts.', 1, 'Clothing rack', 'Apparel', '', 'Pending'],
  ['CC-106', 'Paper Harbour Studio', 'Illustrated cards and notebooks.', 1, 'Standard table', 'Paper Goods', 'Paper Goods', 'Waitlisted'],
  ['CC-107', 'Rain City Candle Co.', 'Hand-poured soy wax candles and gift sets.', 1, 'Standard table', 'Home Décor', '', 'Pending'],
  ['CC-108', 'Juniper Stitch Studio', 'Reworked jackets and embroidered tote bags.', 2, 'Two adjacent booths requested', 'Apparel', '', 'Pending'],
  ['CC-109', 'Saltwater Silver', 'Handmade sterling silver jewellery.', 1, 'Lockable display case', 'Jewellery', 'Jewellery', 'Accepted']
];
const key = 'vscms-prototype-v1';
const fresh = () => seed.map(([id, name, description, booths, needs, suggested, category, status]) =>
  ({id, name, description, booths, needs, suggested, category, status, payment: 'pending', participating: false, notified: false}));
function readRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length === seed.length && saved.every((row, i) =>
      row?.id === seed[i][0] && (row.category === '' || categories.includes(row.category)) &&
      ['Pending', 'Accepted', 'Waitlisted', 'Rejected'].includes(row.status) &&
      (row.status !== 'Accepted' || categories.includes(row.category)))) {
      return fresh().map((row, i) => ({...row, category: saved[i].category, status: saved[i].status, payment: saved[i].status === 'Accepted' && ['verified', 'exempt'].includes(saved[i].payment) ? saved[i].payment : 'pending', participating: saved[i].status === 'Accepted' && saved[i].participating === true, notified: saved[i].notified === true}));
    }
  } catch {}
  return fresh();
}
let records = readRecords();
let record;
let category = '';
let decision = '';
let manual = false;
let storageFailed = false;
const app = document.querySelector('#app');
const filters = {query: '', status: ''};
const statuses = ['Pending', 'Accepted', 'Waitlisted', 'Rejected'];

function counts(exclude) {
  const values = [...baseline];
  for (const row of records) {
    if (row !== exclude && row.status === 'Accepted') values[categories.indexOf(row.category)] += row.booths;
  }
  return {values, total: values.reduce((sum, value) => sum + value, 0)};
}

const confirmed = row => row.status === 'Accepted' && row.payment !== 'pending' && row.participating;
const stage = row => confirmed(row) ? 'Confirmed' : row.payment === 'pending' ? 'Awaiting payment' : 'Awaiting participation';
function saveRecords() { try { localStorage.setItem(key, JSON.stringify(records)); storageFailed = false; } catch { storageFailed = true; } }
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const plural = n => n === 1 ? 'booth' : 'booths';
const statusLabel = status => status === 'Pending' ? 'Pending review' : status;
const badge = status => `<span class="badge ${status.toLowerCase()}">${statusLabel(status)}</span>`;
const button = (label, action, type = 'secondary', attrs = '') =>
  `<button type="button" class="${type}" data-action="${action}" ${attrs}>${label}</button>`;
const actions = (...items) => `<div class="actions">${items.join('')}</div>`;
const panel = (title, content) => `<section class="panel"><h2>${title}</h2>${content}</section>`;
const notice = (title, text, type = 'note') =>
  `<div class="notice ${type}"><strong>${title}</strong><p>${text}</p></div>`;

function render(title, description, body, step = -1) {
  const name = step >= 0 ? `${record.id} · ${record.name}` : date;
  const steps = ['Application', 'Category', 'Decision', 'Confirmation'];
  app.innerHTML = `<div class="page-heading">
    <div class="heading-copy"><p class="eyebrow">${name}</p><h1 tabindex="-1">${title}</h1><p>${description}</p></div>
    ${step >= 0 ? button('← Review queue', 'queue', 'quiet') : ''}
  </div>
  ${step >= 0 ? `<nav aria-label="Review progress"><ol class="steps">${steps.map((label, i) =>
    `<li${i === step ? ' aria-current="step"' : ''} class="${i < step ? 'complete' : ''}"><span>${i < step ? '✓' : i + 1}</span>${label}</li>`).join('')}</ol></nav>` : ''}
  ${body}`;
  app.querySelector('h1').focus({preventScroll: true});
  window.scrollTo(0, 0);
}

function queue() {
  const {total, values} = counts();
  const pending = records.filter(row => row.status === 'Pending').length;
  const accepted = records.filter(row => row.status === 'Accepted');
  const awaiting = accepted.filter(row => row.payment === 'pending').length;
  render('Review queue', 'Review applications and manage allocations for this market date.', `
    <div class="queue-nav">${actions(button('View confirmed roster', 'roster', 'primary'), button('How to use', 'guide', 'secondary'))}</div>
    <details id="guide" class="panel help">
      <summary>How to use this prototype</summary>
      <div class="help-content">
        <ol>
          <li>Search or filter the queue and select <strong>Review</strong> on any application.</li>
          <li>Check the vendor’s submission and booth request, then select <strong>Continue to category</strong>.</li>
          <li>Confirm or change the simulated AI category. Use <strong>Simulate AI unavailable</strong> to try manual review.</li>
          <li>Select <strong>Check capacity</strong>, choose a decision, and select <strong>Save decision</strong>. Return to the queue to see the updated status.</li>
        </ol>
        <p><strong>Try it:</strong> Change Cedar &amp; Clay from Home Décor to Ceramics to see how acceptance affects capacity. Review Rain City Candle Co. under Home Décor to see the full-category warning and available decisions.</p>
        <p>After accepting a vendor, select <strong>Track vendor</strong> to record notification, payment and participation. Decisions are saved in this browser. Use <strong>Reset demo</strong> at the bottom of the page to start over.</p>
      </div>
    </details>
    <section class="metrics" aria-label="Market overview">
      <article><span>Applications</span><strong>${records.length}</strong><small>${pending} pending review</small></article>
      <article><span>Booths reserved</span><strong>${total}<small> / ${marketLimit}</small></strong><progress aria-label="Booths reserved" value="${total}" max="${marketLimit}"></progress></article>
      <article><span>Booths available</span><strong>${marketLimit-total}</strong><small>Across all categories</small></article>
      <article><span>Confirmed vendors</span><strong>${accepted.filter(confirmed).length}</strong><small>Tracked applications</small></article>
      <article><span>Awaiting payment</span><strong>${awaiting}</strong><small>Tracked applications</small></article>
    </section>
    <div class="queue-layout">
    <section class="panel queue-panel" aria-labelledby="queue-title">
      <h2 id="queue-title">Vendor applications</h2>
      <div class="filters">
        <label>Search applications<input id="search" type="search" value="${escape(filters.query)}" placeholder="Vendor, application ID or category"></label>
        <label>Status<select id="status-filter"><option value="">All statuses</option>${statuses.map(status =>
          `<option value="${status}"${filters.status === status ? ' selected' : ''}>${statusLabel(status)}</option>`).join('')}</select></label>
      </div>
      <p class="result-count" id="result-count" role="status"></p><div id="results"></div>
    </section>
    <section class="panel category-capacity" aria-labelledby="capacity-title">
      <h2 id="capacity-title">Capacity by category</h2>
      <ul>${categories.map((name, i) => {
        const remaining = limits[i] - values[i];
        const tracked = accepted.filter(row => row.category === name);
        return `<li>
          <div class="capacity-heading"><strong>${name}</strong><span class="capacity-label${remaining ? '' : ' full'}">${remaining ? remaining + ' open' : 'Full'}</span></div>
          <progress aria-label="${name} booths reserved" value="${values[i]}" max="${limits[i]}"></progress>
          <span>${values[i]} of ${limits[i]} reserved</span>
          <small>${tracked.filter(confirmed).length} confirmed · ${tracked.filter(row => row.payment === 'pending').length} awaiting payment</small>
        </li>`;
      }).join('')}</ul>
      <p class="result-count">Booth totals include preloaded reservations. Vendor status counts cover the tracked applications.</p>
    </section></div>`);
  showResults();
}

function showResults() {
  const query = filters.query.trim().toLowerCase();
  const matches = records.filter(row => (!filters.status || row.status === filters.status) &&
    [row.name, row.id, row.category, row.suggested, row.description].some(value => value.toLowerCase().includes(query)));
  app.querySelector('#result-count').textContent = `${matches.length} of ${records.length} applications`;
  app.querySelector('#results').innerHTML = matches.length ? `<ul class="applications">${matches.map(row => `
    <li>
      <div class="vendor"><strong>${row.name}</strong><span>${row.id} · ${row.category || 'Category pending review'}</span></div>
      <div class="allocation"><span>${row.booths} ${plural(row.booths)} requested</span>${badge(row.status)}
      ${row.status === 'Accepted' ? `<small>${stage(row)}</small>` : ''}</div>
      <div class="row-actions">${button('Review →', row.id, 'secondary', `aria-label="Review ${row.name}"`)}${row.status !== 'Pending' ? button('Track vendor', 'track:' + row.id, 'quiet', `aria-label="Track ${row.name}"`) : ''}</div>
    </li>`).join('')}</ul>` : notice('No matching applications', 'Try a different search or status.') + button('Clear filters', 'clear');
}

function details() {
  render('Application details', 'Check the original submission before reviewing a category.', `
    <div class="split">
      ${panel('Vendor submission', `<p class="lead">${record.description}</p><dl class="facts">
        <div><dt>Source</dt><dd>Jotform · sample import</dd></div><div><dt>Application ID</dt><dd>${record.id}</dd></div></dl>`)}
      ${panel('Booth request', `<dl class="facts"><div><dt>Requested</dt><dd>${record.booths} ${plural(record.booths)}</dd></div>
        <div><dt>Requirements</dt><dd>${record.needs}</dd></div><div><dt>Decision</dt><dd>${badge(record.status)}</dd></div></dl>`)}
    </div>${actions(button('Continue to category →', 'category', 'primary'))}`, 0);
}

function review() {
  const selected = category || record.category || (manual ? '' : record.suggested);
  render('Review category', 'Compare the submission with the suggestion and choose the category to use for capacity.', `
    <div class="split">${panel('Original submission', `<p class="lead">${record.description}</p>`)}
      ${manual ? notice('AI unavailable', 'Choose a category using the original application.', 'warning') :
        panel('Simulated AI suggestion', `<span class="tag">${record.suggested}</span><p>${record.id === 'CC-104'
          ? 'The suggestion emphasizes the planters. The submission also lists ceramic tableware.'
          : 'Check that the proposed category describes the products in the submission.'}</p>`)}
    </div>
    ${panel('Organizer’s reviewed category', `<label for="category-input">Product category</label>
      <select id="category-input" aria-describedby="category-error"><option value="">Choose a category</option>
      ${categories.map(value => `<option${value === selected ? ' selected' : ''}>${value}</option>`).join('')}</select>
      <p id="category-error" class="error" role="alert"></p>`)}
    ${actions(button('Check capacity →', 'capacity', 'primary'), button('← Back', 'details'),
      button(manual ? 'Restore AI suggestion' : 'Simulate AI unavailable', 'manual', 'quiet'))}`, 1);
}

function availability() {
  const {values, total} = counts(record);
  const index = categories.indexOf(category);
  const used = values[index];
  const limit = limits[index];
  return {used, limit, total, full: limit-used < record.booths || marketLimit-total < record.booths};
}
function capacity() {
  const {used, limit, total, full} = availability();
  const options = full ? ['Waitlisted', 'Rejected'] : ['Accepted', 'Waitlisted', 'Rejected'];
  const optionText = {Accepted: ['Accept', 'Reserve the requested booth space.'], Waitlisted: ['Waitlist', 'Keep the application eligible. No booth reserved.'], Rejected: ['Reject', 'Close the application. No booth reserved.']};
  render('Capacity and decision', `${category} · ${record.booths} ${plural(record.booths)} requested`, `
    <div class="split">
      ${panel(category, `<strong class="capacity-value">${limit-used} available</strong><progress aria-label="${category} booths reserved" value="${used}" max="${limit}"></progress><p>${used} of ${limit} reserved</p>`)}
      ${panel('Overall market', `<strong class="capacity-value">${marketLimit-total} available</strong><progress aria-label="Total booths reserved" value="${total}" max="${marketLimit}"></progress><p>${total} of ${marketLimit} reserved</p>`)}
    </div>
    ${full ? notice('Acceptance unavailable', 'The requested booth count exceeds available space. Check the category or choose another decision.', 'warning') :
      notice('If accepted', `${used+record.booths} of ${limit} category booths and ${total+record.booths} of ${marketLimit} market booths will be reserved.`)}
    ${record.status === 'Accepted' ? notice('Existing allocation', 'This application’s current reservation is excluded from the capacity above so it is counted once if you accept it again.') : ''}
    <fieldset class="panel decision"><legend>Selection decision</legend>
    ${options.map(value => `<label><input type="radio" name="decision" value="${value}"${decision === value ? ' checked' : ''}><span><strong>${optionText[value][0]}</strong><small>${optionText[value][1]}</small></span></label>`).join('')}
    <p class="error" id="decision-error" role="alert"></p></fieldset>
    ${actions(button('Save decision', 'save', 'primary'), button('← Back to category', 'category'))}`, 2);
}

function save() {
  const option = app.querySelector('input[name=decision]:checked');
  if (!option) {
    app.querySelector('#decision-error').textContent = 'Choose a decision before saving.';
    app.querySelector('input[name=decision]').focus();
    return;
  }
  decision = option.value;
  if (decision === 'Accepted' && availability().full) return;
  record.category = category;
  if (record.status !== decision) record.notified = false;
  if (decision !== 'Accepted') { record.payment = 'pending'; record.participating = false; }
  record.status = decision;
  saveRecords();
  render('Decision saved', 'The review queue now reflects this decision.', `
    ${notice(record.name + ' · ' + decision,
      decision === 'Accepted' ? `${record.booths} ${plural(record.booths)} reserved · ${stage(record)}` : 'No booths reserved.', 'success')}
    ${panel('Updated market capacity', `<p>${counts().total} of ${marketLimit} booths reserved</p>`)}
    ${storageFailed ? notice('Session only', 'This browser could not store the decision after a reload.', 'warning') : ''}
    ${actions(button('Track vendor →', 'track:' + record.id, 'primary'), button('Back to review queue', 'queue'))}`, 3);
}
function tracking() {
  const accepted = record.status === 'Accepted';
  render('Track vendor', record.name + ' · ' + record.id, `
    ${notice('Selection decision', record.status + (accepted ? ' · ' + stage(record) : ''))}
    <form id="tracking">
      ${panel('Applicant notification', `<label class="checkline"><input name="notified" type="checkbox"${record.notified ? ' checked' : ''}> Staff communicated the decision externally</label>`)}
      ${accepted ? panel('Payment and participation', `<label>External payment status<select name="payment">
        ${[['pending','Awaiting payment'],['verified','Verified externally'],['exempt','Authorized exemption']].map(([value,label]) =>
          `<option value="${value}"${record.payment === value ? ' selected' : ''}>${label}</option>`).join('')}
        </select></label><label class="checkline"><input type="checkbox" name="participating"${record.participating ? ' checked' : ''}> Vendor confirmed participation</label>
        <p class="result-count">Both updates apply to the same allocation. The booth count stays unchanged.</p>`) : ''}
      <div class="actions"><button type="submit" class="primary">Save tracking changes</button>${button('Back to review queue', 'queue')}${button('View confirmed roster', 'roster')}</div>
    </form>`);
}
function roster() {
  const rows = records.filter(confirmed);
  render('Confirmed roster', 'Review vendors with verified or exempt payment and confirmed participation.', panel('Eligible vendors', rows.length ? `<ul class="applications">${rows.map(row => `<li><div class="vendor"><strong>${row.name}</strong><span>${row.category} · ${row.needs}</span></div><div>${row.booths} ${plural(row.booths)} reserved</div>${button('Track vendor', 'track:' + row.id)}</li>`).join('')}</ul>` : '<p>No tracked applications meet the roster criteria yet.</p>') + actions(button('Back to review queue', 'queue')));
}
app.addEventListener('submit', event => {
  if (event.target.id !== 'tracking') return;
  event.preventDefault();
  const values = new FormData(event.target);
  record.notified = values.has('notified');
  if (record.status === 'Accepted') { record.payment = values.get('payment'); record.participating = values.has('participating'); }
  saveRecords(); tracking();
  app.querySelector('form').insertAdjacentHTML('beforebegin', storageFailed ? notice('Saved for this session', 'This browser could not persist the update.', 'warning') : '<p class="notice success" role="status">Tracking changes saved.</p>');
});


app.addEventListener('input', event => {
  if (event.target.id === 'search') {
    filters.query = event.target.value;
    showResults();
  }
});
app.addEventListener('change', event => {
  if (event.target.id === 'status-filter') {
    filters.status = event.target.value;
    showResults();
  }
  if (event.target.name === 'decision') {
    decision = event.target.value;
    app.querySelector('#decision-error').textContent = '';
  }
  if (event.target.id === 'category-input') {
    if (category !== event.target.value) decision = '';
    category = event.target.value;
    app.querySelector('#category-error').textContent = '';
  }
});
app.addEventListener('click', event => {
  const action = event.target.closest('button')?.dataset.action;
  const selected = records.find(row => row.id === action);
  if (selected) {
    record = selected;
    category = '';
    decision = '';
    manual = false;
    details();
  } else if (action?.startsWith('track:')) {
    record = records.find(row => row.id === action.slice(6));
    if (record && record.status !== 'Pending') tracking();
  } else if (action === 'roster') roster();
  else if (action === 'guide') {
    const guide = app.querySelector('#guide'); guide.open = true; guide.querySelector('summary').focus();
  } else if (action === 'queue') queue();
  else if (action === 'clear') {
    filters.query = '';
    filters.status = '';
    queue();
  } else if (action === 'details') details();
  else if (action === 'category') review();
  else if (action === 'manual') {
    category = '';
    manual = !manual;
    review();
  } else if (action === 'capacity') {
    const input = app.querySelector('#category-input');
    if (!categories.includes(input.value)) {
      app.querySelector('#category-error').textContent = 'Choose a product category to continue.';
      input.focus();
      return;
    }
    if (category !== input.value) decision = '';
    category = input.value;
    capacity();
  } else if (action === 'save') save();
});

const resetDialog = document.querySelector('#reset-dialog');
document.querySelector('#reset').addEventListener('click', () => resetDialog.showModal());
document.querySelector('#confirm-reset').addEventListener('click', () => {
  records = fresh();
  Object.assign(filters, {query: '', status: ''});
  storageFailed = false;
  try { localStorage.removeItem(key); } catch {}
  resetDialog.close();
  queue();
});

// Client-side classroom sign-in. The demo credentials are public by design.
const sessionKey = 'vscms-admin-demo-session';
const signIn = document.querySelector('#sign-in');
const signInForm = document.querySelector('#sign-in-form');
const signInError = document.querySelector('#sign-in-error');
const username = document.querySelector('#username');
const password = document.querySelector('#password');
const togglePassword = document.querySelector('#toggle-password');

function setPasswordVisible(visible) {
  password.type = visible ? 'text' : 'password';
  togglePassword.textContent = visible ? 'Hide password' : 'Show password';
}

function setAdminView(active) {
  signIn.hidden = active;
  app.hidden = !active;
  document.querySelector('#admin-menu').hidden = !active;
  document.querySelector('#reset').hidden = !active;
  document.querySelector('#skip').href = active ? '#app' : '#sign-in';
  if (active) {
    queue();
  } else {
    app.replaceChildren();
    Object.assign(filters, {query: '', status: ''});
    record = undefined;
    signInForm.reset();
    setPasswordVisible(false);
    signInError.textContent = '';
    password.removeAttribute('aria-invalid');
    password.removeAttribute('aria-describedby');
  }
}

togglePassword.addEventListener('click', () => setPasswordVisible(password.type === 'password'));
signInForm.addEventListener('input', () => {
  signInError.textContent = '';
  password.removeAttribute('aria-invalid');
  password.removeAttribute('aria-describedby');
});
signInForm.addEventListener('submit', event => {
  event.preventDefault();
  if (username.value.trim().toLowerCase() !== 'admin' || password.value !== 'Market604!') {
    signInError.textContent = 'The demo username or password is incorrect. Check the credentials in the project report.';
    password.setAttribute('aria-invalid', 'true');
    password.setAttribute('aria-describedby', 'sign-in-error');
    password.focus();
    return;
  }
  try { sessionStorage.setItem(sessionKey, 'active'); } catch {}
  signInForm.reset();
  setPasswordVisible(false);
  setAdminView(true);
});
document.querySelector('#sign-out').addEventListener('click', () => {
  try { sessionStorage.removeItem(sessionKey); } catch {}
  setAdminView(false);
  username.focus();
});

let resumeAdmin = false;
try { resumeAdmin = sessionStorage.getItem(sessionKey) === 'active'; } catch {}
setAdminView(resumeAdmin);

'use strict';

const categories = ['Ceramics', 'Home Décor', 'Apparel', 'Jewellery', 'Paper Goods'];
const defaultCapacity = {marketLimit: 32, limits: [6, 6, null, 6, 7]};

const boothFeeCents = 5000;
const baseline = [5, 6, 4, 5, 7];
const originalEvent = {id:'original', name:'Lonsdale Quay Holiday Market', day:'2026-12-12', limit:32, sample:true};
const winterEvent = {id:'demo-winter-makers', name:'Winter Makers Market', day:'2026-12-20', limit:20, sample:true};
const demoStaff = {id:'demo', name:'Bahar', role:'Administrator'};
const demoEmployee = {id:'demo-morgan', name:'Morgan Demo', role:'Administrative Staff'};
const eventsKey = 'vscms-market-dates';
const staffKey = 'vscms-staff-profiles';
// Classroom demo accounts select local workspaces on this device.
const demoAccounts = new Map([
  ['admin', 'admin123'],
  ['admin2', 'admin234']
]);
let account = null;
const workspaceKey = key => account === 'admin2' ? 'vscms-presenter:' + key : key;
const marketDate = day => new Intl.DateTimeFormat('en-CA', {
  weekday:'long', year:'numeric', month:'long', day:'numeric', timeZone:'UTC'
}).format(new Date(day + 'T12:00:00Z'));
const shortMarketDate = day => new Intl.DateTimeFormat('en-CA', {
  month:'short', day:'numeric', year:'numeric', timeZone:'UTC'
}).format(new Date(day + 'T12:00:00Z'));

function readList(storageKey) {
  try {
    const values = JSON.parse(localStorage.getItem(workspaceKey(storageKey)));
    if (!Array.isArray(values)) return [];
    const builtinId = storageKey === eventsKey ? originalEvent.id : demoStaff.id;
    return [...new Map(values.filter(item => item?.id && item.id !== builtinId)
      .map(item => [item.id, item])).values()];
  } catch { return []; }
}
let events = [];
let staff = [];
let eventRecord = originalEvent;
let employee = demoStaff;
const canOrganize = () => employee === demoStaff || employee.role === 'Market Organizer';
const canAdminister = () => employee === demoStaff || employee.role === 'Administrative Staff';
const seed = [
  ['CC-104', 'Cedar & Clay', 'Handmade ceramic mugs, bowls and planters.', 1, 'Electrical access requested', 'Home Décor', '', 'Pending'],
  ['CC-105', 'North Shore Threads', 'Screen-printed cotton tees and sweatshirts.', 1, 'Clothing rack', 'Apparel', '', 'Pending'],
  ['CC-106', 'Paper Harbour Studio', 'Illustrated cards and notebooks.', 1, 'Standard table', 'Paper Goods', 'Paper Goods', 'Waitlisted'],
  ['CC-107', 'Rain City Candle Co.', 'Hand-poured soy wax candles and gift sets.', 1, 'Standard table', 'Home Décor', '', 'Pending'],
  ['CC-108', 'Juniper Stitch Studio', 'Reworked jackets and embroidered tote bags.', 2, 'Two adjacent booths requested', 'Apparel', '', 'Pending'],
  ['CC-109', 'Saltwater Silver', 'Handmade sterling silver jewellery.', 1, 'Lockable display case', 'Jewellery', 'Jewellery', 'Accepted']
];
const recordKey = () => workspaceKey(eventRecord === originalEvent ? 'vscms-prototype-v1' : 'vscms-bookings:' + eventRecord.id);
const capacityKey = () => workspaceKey(eventRecord === originalEvent ? 'vscms-capacity-2026-12-12' : 'vscms-capacity:' + eventRecord.id);
const fresh = () => (eventRecord.sample ? seed : []).map(([id, name, description, booths, needs, suggested, category, status]) =>
  ({id, name, description, booths, needs, suggested, category, status, payment: 'pending', participating: false, notified: false, release: '', decisions: [], evidence: null}));
function readRecords() {
  try {
    const initial = fresh();
    const saved = JSON.parse(localStorage.getItem(recordKey()));
    if (Array.isArray(saved) && saved.length === initial.length && saved.every((row, i) =>
      row?.id === initial[i].id && (row.category === '' || categories.includes(row.category)) &&
      ['Pending', 'Accepted', 'Waitlisted', 'Rejected'].includes(row.status) &&
      (row.status !== 'Accepted' || categories.includes(row.category)))) {
      return initial.map((row, i) => {
        const item = saved[i];
        const evidence = item.evidence && typeof item.evidence.actor === 'string' ? item.evidence : null;
        const accepted = item.status === 'Accepted';
        return {...row, category: item.category, status: item.status, evidence,
          payment: accepted && evidence && ['verified', 'exempt'].includes(item.payment) ? item.payment : 'pending',
          participating: accepted && item.participating === true,
          release: accepted && ['Withdrawn', 'Cancelled'].includes(item.release) ? item.release : '',
          notified: item.notified === true, noticeAt: item.noticeAt || null,
          decisions: Array.isArray(item.decisions) ? item.decisions.filter(entry =>
            entry && typeof entry.actor === 'string' && typeof entry.at === 'string') : []};
      });
    }
  } catch {}
  return fresh();
}
let records = [];
let record;
let category = '';
let decision = '';
let manual = false;

const app = document.querySelector('#app');
const filters = {query: '', status: ''};
const statuses = ['Pending', 'Accepted', 'Waitlisted', 'Rejected', 'Withdrawn', 'Cancelled'];
const queueStatuses = [...statuses, 'Awaiting payment', 'Awaiting participation', 'Confirmed'];
const active = row => row.status === 'Accepted' && !row.release;
const displayStatus = row => row.release || row.status;
const money = cents => new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD'}).format(cents / 100);
const timeLabel = value => new Date(value).toLocaleString('en-CA', {timeZone: 'America/Vancouver', timeZoneName: 'short'});

function counts(exclude) {
  const values = eventRecord === originalEvent ? [...baseline] : categories.map(() => 0);
  for (const row of records) {
    if (row !== exclude && active(row)) values[categories.indexOf(row.category)] += row.booths;
  }
  return {values, total: values.reduce((sum, value) => sum + value, 0)};
}

function readCapacitySettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(capacityKey()));
    if (Number.isSafeInteger(saved?.marketLimit) && saved.marketLimit > 0 &&
        Array.isArray(saved.limits) && saved.limits.length === categories.length &&
        saved.limits.every(limit => limit === null || (Number.isSafeInteger(limit) && limit >= 0))) {
      return saved;
    }
  } catch {}
  return eventRecord === originalEvent ? defaultCapacity : {marketLimit:eventRecord.limit, limits:categories.map(() => null)};
}

const confirmed = row => active(row) && row.payment !== 'pending' && row.participating;
const stage = row => confirmed(row) ? 'Confirmed' : row.payment === 'pending' ? 'Awaiting payment' : 'Awaiting participation';
function commitRecord(update) {
  const next = records.map(row => row === record ? update : row);
  try {
    localStorage.setItem(recordKey(), JSON.stringify(next));
  } catch {
    return false;
  }
  records = next;
  record = update;
  return true;
}
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const plural = n => n === 1 ? 'booth' : 'booths';
const statusLabel = status => status === 'Pending' ? 'Pending review' : status;
const badge = status => `<span class="badge ${status.toLowerCase()}">${statusLabel(status)}</span>`;
const button = (label, action, type = 'secondary', attrs = '') =>
  `<button type="button" class="${type}" data-action="${action}" ${attrs}>${label}</button>`;
const followUp = (row, type = 'secondary') => button(
  row.status === 'Accepted' ? 'Manage booking' : 'Update notification',
  'follow-up:' + row.id, type, `aria-label="${row.status === 'Accepted' ? 'Manage booking for' : 'Update notification for'} ${row.name}"`
);
const actions = (...items) => `<div class="actions">${items.join('')}</div>`;
const panel = (title, content) => `<section class="panel"><h2>${title}</h2>${content}</section>`;
const notice = (title, text, type = 'note') =>
  `<div class="notice ${type}"><strong>${title}</strong><p>${text}</p></div>`;

function workspacePicker(label, selected, items, scope, subtitle) {
  return `<details class="workspace-picker">
    <summary><span class="picker-label">${label}</span><strong>${escape(selected.name)}</strong>
      <span class="picker-description">${escape(subtitle(selected))}</span></summary>
    <ul class="picker-options" aria-label="${label} options">${items.map(item =>
      `<li><button type="button" class="picker-option" data-action="${scope}:${escape(item.id)}"
        ${item === selected ? 'aria-current="true"' : ''}><strong>${escape(item.name)}</strong>
        <span class="picker-description">${escape(subtitle(item))}</span></button></li>`).join('')}</ul>
  </details>`;
}

function render(title, description, body, step = -1, currentPage = 'queue') {
  const pages = [['dashboard', 'Overview'], ['queue', 'Review queue'],
    ...(canAdminister() ? [['manage-capacity', 'Manage capacity'], ['roster', 'Confirmed roster']] : []),
    ['events', 'Events'], ['staff', 'Employees'], ['guide', 'Guide']];
  const links = pages.map(([action, label], index) =>
    `${index === 0 || action === 'events' ? `<p class="nav-section">${index === 0 ? 'Operations' : 'Workspace'}</p>` : ''}
    ${button(label, action, 'quiet', currentPage === action ? 'aria-current="page"' : '')}`).join('');
  const navigation = `<aside class="workspace-sidebar">
    <p class="workspace-label">Vendor workspace</p>
    <nav class="workspace-nav" aria-label="Market workspace">${links}</nav>
  </aside>
  <details class="mobile-workspace">
    <summary>Menu <span>${pages.find(([action]) => action === currentPage)?.[1] || title}</span></summary>
    <nav class="workspace-nav" aria-label="Market workspace">${links}</nav>
  </details>`;
  const name = step >= 0 ? `${record.id} · ${record.name}` : '';
  document.querySelector('.admin-name').textContent = employee.name;
  document.querySelector('.admin-avatar').textContent = employee.name.charAt(0).toUpperCase();
  const steps = ['Application', 'Category', 'Decision', 'Confirmation'];
  app.innerHTML = `${navigation}<div class="workspace-content">
  <div class="workspace-topline">
    <p class="workspace-event"><strong>${escape(eventRecord.name)}</strong><span>${marketDate(eventRecord.day)}</span></p>
    <div class="event-toolbar">${workspacePicker('Switch event', eventRecord, events, 'event', item => shortMarketDate(item.day))}</div>
  </div>
  <div class="page-heading${currentPage === 'dashboard' ? ' dashboard-heading' : ''}">
    <div class="heading-copy">${name ? `<p class="eyebrow">${name}</p>` : ''}<h1 tabindex="-1">${title}</h1><p>${description}</p></div>
    ${step >= 0 ? button('← Review queue', 'queue', 'quiet') : ''}
  </div>
  ${step >= 0 ? `<nav aria-label="Review progress"><ol class="steps">${steps.map((label, i) =>
    `<li${i === step ? ' aria-current="step"' : ''} class="${i < step ? 'complete' : ''}"><span>${i < step ? '✓' : i + 1}</span>${label}</li>`).join('')}</ol></nav>` : ''}
  ${body}</div>`;
  app.querySelector('h1').focus({preventScroll: true});
  window.scrollTo(0, 0);
}

function dashboard() {
  const {marketLimit, limits} = readCapacitySettings();
  const {total, values} = counts();
  const accepted = records.filter(active);
  const pending = records.filter(row => row.status === 'Pending').length;
  const awaitingPayment = accepted.filter(row => row.payment === 'pending').length;
  const awaitingParticipation = accepted.filter(row => stage(row) === 'Awaiting participation').length;
  const cedar = records.find(row => row.id === 'CC-104');
  const onRoster = !!cedar && confirmed(cedar);
  const reserved = !!cedar && active(cedar);
  const settled = reserved && cedar.payment !== 'pending';
  const needsFollowUp = reserved && (!onRoster || !cedar.notified);
  const canContinue = needsFollowUp || onRoster ? canAdminister() : canOrganize();
  const focusAction = !canContinue ? 'staff' : needsFollowUp ? 'follow-up:CC-104' : onRoster ? 'roster' : 'CC-104';
  const focusLabel = !canContinue ? 'Switch employee profile' : needsFollowUp ? (settled ? 'Complete Cedar & Clay booking' : 'Record Cedar & Clay payment') : onRoster ? 'View confirmed roster' : 'Review Cedar & Clay';
  const milestones = [
    ['Review and reserve', reserved, 'Correct the category to Ceramics and accept the one-booth request.'],
    ['Verify payment', settled, 'Record the demo e-transfer or an authorized exemption.'],
    ['Confirm participation', reserved && cedar.participating, 'Record the vendor’s participation separately.'],
    ['Check the roster', onRoster, 'Find the vendor, one booth, and electrical access requirement.'],
  ];
  const next = milestones.findIndex(([, done]) => !done);
  const rosterCount = accepted.filter(confirmed).length;
  const full = categories.filter((_, i) => limits[i] !== null && values[i] >= limits[i]);
  render('Market overview', 'Track vendor decisions and booth availability for this market date.', `
    <section class="dashboard-shortcuts" aria-label="Vendor status shortcuts">
      ${[
        ['Pending review', pending, 'filter:Pending'],
        ['Awaiting payment', awaitingPayment, 'filter:Awaiting payment'],
        ['Awaiting participation', awaitingParticipation, 'filter:Awaiting participation'],
        ['Confirmed vendors', rosterCount, canAdminister() ? 'roster' : 'filter:Confirmed'],
      ].map(([label, value, action]) => `<button class="dashboard-stat" type="button" data-action="${action}">
        <span class="stat-label">${label}</span><strong>${value}</strong><span class="stat-arrow" aria-hidden="true">↗</span>
      </button>`).join('')}
    </section>
    <div class="market-dashboard">
      ${cedar ? `<section class="panel demo-journey" aria-labelledby="journey-title">
        <div class="journey-title"><h2 id="journey-title">Cedar &amp; Clay walkthrough</h2>${badge(displayStatus(cedar))}</div>
        <p class="booking-help">Follow application CC-104 from review to the confirmed roster.</p>
        ${actions(button(focusLabel, focusAction, 'primary'))}
        <ol class="journey-steps">${milestones.map(([label, done, hint], i) =>
          `<li class="${done ? 'journey-done' : ''}"${i === next ? ' aria-current="step"' : ''}>
            <span class="journey-number" aria-hidden="true">${done ? '✓' : i + 1}</span>
            <div><strong>${label}</strong>${done ? '<span class="visually-hidden"> complete</span>' : ''}<p>${hint}</p></div>
          </li>`).join('')}</ol>
      </section>` : panel('Applications', `<p>No applications have been added for this event. Sample applications are separate for each event.</p>
        ${canAdminister() ? actions(button('Load sample applications', 'load-sample', 'primary')) : ''}<p id="sample-error" class="error" role="alert"></p>`)}
      <aside class="dashboard-side" aria-label="Market activity">
        <section class="panel market-pulse">
          <h2>Booth availability</h2>
          <p class="pulse-count"><strong>${marketLimit - total}</strong> of ${marketLimit} available</p>
          <progress aria-label="Overall booths reserved" value="${total}" max="${marketLimit}"></progress>
          <p>${total} reserved${full.length ? ' · Full categories: ' + full.join(', ') : ''}</p>
        </section>
        ${cedar && eventRecord === originalEvent ? `<section class="panel market-tasks">
          <h2>Try a capacity exception</h2>
          <p class="booking-help">Review Rain City Candle Co. to see how a category cap affects acceptance while the market still has open booths.</p>
          ${actions(button('Review Rain City Candle Co.', 'CC-107', 'secondary'))}
        </section>` : ''}
      </aside>
    </div>`, -1, 'dashboard');
}

function guidePage() {
  render('Guide', 'Follow the vendor workflow or try a capacity or save exception.', `
    <div class="guide-layout">
      ${panel('Review an application', `<ol class="guide-steps">
        <li>Use <strong>Switch event</strong> to choose the market date, then open <strong>Review queue</strong>.</li>
        <li>Open a pending application and check the vendor’s submission and booth request.</li>
        <li>Confirm or change the suggested category. Select <strong>Simulate AI unavailable</strong> to try manual review.</li>
        <li>Select <strong>Check capacity</strong>, choose an outcome, and select <strong>Save decision</strong>.</li>
      </ol>${actions(button('Open review queue', 'queue', 'secondary'))}`)}
      ${panel('Complete the booking', `<p>Open <strong>Manage booking</strong> for an accepted vendor. Record the applicant notification, verify payment or record an exemption, then confirm participation separately. Save the updates and check the <strong>Confirmed roster</strong>.</p>
      <p class="result-count">Use <strong>Employees</strong> to switch profiles. The Market Organizer records decisions, and Administrative Staff handle booking updates and rosters.</p>`)}
      ${panel('Try the sample scenarios', `<ul class="guide-steps">
        <li>At the original Lonsdale Quay event, change <strong>Cedar &amp; Clay</strong> from Home Décor to Ceramics and accept its one-booth request.</li>
        <li>For <strong>Rain City Candle Co.</strong>, keep Home Décor selected to see the category-cap warning in the original demo. Try increasing its cap in <strong>Manage capacity</strong>.</li>
        <li>Select <strong>Simulate a failed save</strong> before saving a decision. Check that the prior decision and booth count are preserved, then retry.</li>
      </ul><p class="result-count">Updates are saved in this browser. <strong>Reset demo</strong> restores the selected event’s starting data.</p>`)}
    </div>`, -1, 'guide');
}

function queue(capacitySaved = false) {
  const {marketLimit, limits} = readCapacitySettings();
  const {total, values} = counts();
  const pending = records.filter(row => row.status === 'Pending').length;
  const accepted = records.filter(active);
  const awaiting = accepted.filter(row => row.payment === 'pending').length;
  render('Review queue', 'Review applications and manage allocations for this market date.', `
    ${capacitySaved ? '<p class="notice success" id="capacity-saved" tabindex="-1" role="status">Capacity limits saved. The dashboard reflects the new limits.</p>' : ''}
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
        <label>Status<select id="status-filter"><option value="">All statuses</option>${queueStatuses.map(status =>
          `<option value="${status}"${filters.status === status ? ' selected' : ''}>${statusLabel(status)}</option>`).join('')}</select></label>
      </div>
      <p class="result-count" id="result-count" role="status"></p><div id="results"></div>
    </section>
    <section class="panel category-capacity" aria-labelledby="capacity-title">
      <h2 id="capacity-title">Capacity by category</h2>
      <ul>${categories.map((name, i) => {
        const limit = limits[i];
        const remaining = limit === null ? null : limit - values[i];
        const tracked = accepted.filter(row => row.category === name);
        return `<li>
          <div class="capacity-heading"><strong>${name}</strong><span class="capacity-label${remaining === 0 ? ' full' : ''}">${limit === null ? 'No category cap' : remaining ? remaining + ' open' : 'Full'}</span></div>
          ${limit === null ? `<span>${values[i]} reserved · Overall market limit applies</span>` :
            `${limit ? `<progress aria-label="${name} booths reserved" value="${values[i]}" max="${limit}"></progress>` : ''}
            <span>${values[i]} of ${limit} reserved</span>`}
          <small>${tracked.filter(confirmed).length} confirmed · ${tracked.filter(row => row.payment === 'pending').length} awaiting payment</small>
        </li>`;
      }).join('')}</ul>
      <p class="result-count">Booth totals include preloaded reservations. Vendor status counts cover the tracked applications.</p>
    </section></div>`, -1, 'queue');
  showResults();
  if (capacitySaved) app.querySelector('#capacity-saved').focus();
}

function manageCapacity() {
  const {marketLimit, limits} = readCapacitySettings();
  const {total, values} = counts();
  if (!canAdminister()) return restricted('Manage capacity', 'Administrative Staff');
  render('Manage capacity', 'Administrative Staff can update booth limits for this market date.', `
    <form id="capacity-settings" class="panel capacity-settings" novalidate>
      <div class="capacity-market-field">
        <div><h2>Overall market</h2><p id="market-reserved">${total} booths reserved</p></div>
        <label for="market-limit">Overall booth limit
          <input id="market-limit" name="overall" type="number" min="${Math.max(1, total)}" step="1" value="${marketLimit}" aria-describedby="market-reserved">
        </label>
      </div>
      <h2>Category limits</h2>
      <p id="category-cap-help">Leave a category blank to apply the overall market limit alone.</p>
      <div class="capacity-category-fields">
        ${categories.map((name, i) => `
          <div class="capacity-setting-row">
            <div><label for="category-cap-${i}">${name} cap</label><small id="category-reserved-${i}">${values[i]} reserved</small></div>
            <input id="category-cap-${i}" name="category-${i}" type="number" min="${values[i]}" step="1" value="${limits[i] ?? ''}" placeholder="No cap" aria-describedby="category-reserved-${i} category-cap-help">
          </div>`).join('')}
      </div>
      <p id="capacity-settings-error" class="error" role="alert"></p>
      <div class="actions"><button type="submit" class="primary">Save capacity limits</button>${button('Cancel', 'queue', 'quiet')}</div>
    </form>`, -1, 'manage-capacity');
}

function saveCapacitySettings(form) {
  const {total, values} = counts();
  const marketField = form.elements.namedItem('overall');
  const categoryFields = categories.map((_, i) => form.elements.namedItem('category-' + i));
  const marketLimit = marketField.valueAsNumber;
  const limits = categoryFields.map(input => input.value === '' && !input.validity.badInput ? null : input.valueAsNumber);
  const error = app.querySelector('#capacity-settings-error');
  for (const field of [marketField, ...categoryFields]) field.removeAttribute('aria-invalid');
  const invalidCategory = limits.findIndex((limit, i) => limit !== null && (!Number.isSafeInteger(limit) || limit < values[i] || limit > marketLimit));
  const invalidMarket = !Number.isSafeInteger(marketLimit) || marketLimit < Math.max(1, total);
  if (invalidMarket || invalidCategory >= 0) {
    const field = invalidMarket ? marketField : categoryFields[invalidCategory];
    error.textContent = invalidMarket
      ? `Enter an overall whole-number limit of at least ${Math.max(1, total)}.`
      : `Enter a whole-number ${categories[invalidCategory]} cap between ${values[invalidCategory]} and the overall limit, or leave it blank for no category cap.`;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    return;
  }
  try {
    localStorage.setItem(capacityKey(), JSON.stringify({marketLimit, limits}));
  } catch {
    error.textContent = 'Could not save capacity limits. The prior limits are unchanged. Select Save capacity limits to retry.';
    return;
  }
  queue(true);
}

function showResults() {
  const query = filters.query.trim().toLowerCase();
  const matches = records.filter(row => (!filters.status || displayStatus(row) === filters.status || (active(row) && stage(row) === filters.status)) &&
    [row.name, row.id, row.category, row.suggested, row.description].some(value => value.toLowerCase().includes(query)));
  app.querySelector('#result-count').textContent = `${matches.length} of ${records.length} applications`;
  app.querySelector('#results').innerHTML = matches.length ? `<ul class="applications">${matches.map(row => `
    <li>
      <div class="vendor"><strong>${row.name}</strong><span>${row.id} · ${row.category || 'Category pending review'}</span></div>
      <div class="allocation"><span>${row.booths} ${plural(row.booths)} ${active(row) ? 'reserved' : 'requested'}</span>${badge(displayStatus(row))}
      ${active(row) ? `<small>${stage(row)}</small>` : row.release ? '<small>Booth released</small>' : row.status !== 'Pending' ? `<small>${row.notified ? 'Vendor notified' : 'Notification due'}</small>` : ''}</div>
      <div class="row-actions">${row.status === 'Pending' ? button('Review →', row.id, 'secondary', `aria-label="Review ${row.name}"`) : followUp(row)}</div>
    </li>`).join('')}</ul>` : notice('No matching applications', 'Try a different search or status.') + button('Clear filters', 'clear');
}

function details() {
  render('Application details', 'Check the original submission before reviewing a category.', `
    <div class="split">
      ${panel('Vendor submission', `<p class="lead">${record.description}</p><dl class="facts">
        <div><dt>Source</dt><dd>Jotform · sample import</dd></div><div><dt>Application ID</dt><dd>${record.id}</dd></div></dl><p class="result-count">Proposed intake: Administrative Staff import a Jotform export. The submission ID prevents duplicate applications.</p>`)}
      ${panel('Booth request', `<dl class="facts"><div><dt>Requested</dt><dd>${record.booths} ${plural(record.booths)}</dd></div>
        <div><dt>Requirements</dt><dd>${record.needs}</dd></div><div><dt>Decision</dt><dd>${badge(displayStatus(record))}</dd></div></dl>`)}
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
  const {marketLimit, limits} = readCapacitySettings();
  const {values, total} = counts(record);
  const index = categories.indexOf(category);
  const used = values[index];
  const limit = limits[index];
  const categoryFull = limit !== null && limit - used < record.booths;
  const marketFull = marketLimit - total < record.booths;
  return {used, limit, total, marketLimit, categoryFull, marketFull};
}
function capacity() {
  const {used, limit, total, marketLimit, categoryFull, marketFull} = availability();
  const full = categoryFull || marketFull;
  const constraint = categoryFull && marketFull ? 'Both limits leave' : categoryFull ? 'The category limit leaves' : 'The overall market limit leaves';
  const options = full ? ['Waitlisted', 'Rejected'] : ['Accepted', 'Waitlisted', 'Rejected'];
  const optionText = {Accepted: ['Accept', 'Reserve the requested booth space.'], Waitlisted: ['Waitlist', 'Keep the application eligible. No booth reserved.'], Rejected: ['Reject', 'Close the application. No booth reserved.']};
  render('Capacity and decision', `${category} · ${record.booths} ${plural(record.booths)} requested`, `
    <div class="split">
      ${panel(category, limit === null ? `<strong class="capacity-value">No category cap</strong><p>${used} reserved. The overall market limit applies.</p>` : `<strong class="capacity-value">${limit-used} available</strong>${limit ? `<progress aria-label="${category} booths reserved" value="${used}" max="${limit}"></progress>` : ''}<p>${used} of ${limit} reserved</p>`)}
      ${panel('Overall market', `<strong class="capacity-value">${marketLimit-total} available</strong><progress aria-label="Total booths reserved" value="${total}" max="${marketLimit}"></progress><p>${total} of ${marketLimit} reserved</p>`)}
    </div>
    ${full ? notice('Acceptance unavailable', `${constraint} too little room for this request. Recheck capacity or choose another decision.`, 'warning') :
      notice('If accepted', `${limit === null ? "" : `${used+record.booths} of ${limit} category booths and `}${total+record.booths} of ${marketLimit} market booths will be reserved.`)}
    ${active(record) ? notice('Existing allocation', 'This application’s current reservation is excluded from the capacity above so it is counted once if you accept it again.') : ''}
    <fieldset class="panel decision"><legend>Selection decision</legend>
    ${options.map(value => `<label><input type="radio" name="decision" value="${value}"${decision === value ? ' checked' : ''}><span><strong>${optionText[value][0]}</strong><small>${optionText[value][1]}</small></span></label>`).join('')}
    ${record.status !== 'Pending' ? `<p class="result-count">Current saved decision: ${displayStatus(record)}.</p>` : ''}
    <label class="checkline"><input type="checkbox" id="simulate-save-failure"> Simulate a failed save (demo)</label>
    <p class="error" id="decision-error" role="alert"></p></fieldset>
    ${actions(button('Save decision', 'save', 'primary'), button('← Back to category', 'category'))}`, 2);
}

function save() {
  if (!canOrganize()) return restricted('Save decision', 'Market Organizer');
  const option = app.querySelector('input[name=decision]:checked');
  if (!option) {
    app.querySelector('#decision-error').textContent = 'Choose a decision before saving.';
    app.querySelector('input[name=decision]').focus();
    return;
  }
  decision = option.value;
  const error = app.querySelector('#decision-error');
  const {marketLimit, categoryFull, marketFull} = availability();
  if (decision === 'Accepted' && (categoryFull || marketFull)) {
    error.textContent = 'The requested booths are no longer available. Recheck capacity or choose another decision.';
    return;
  }
  const keepBooking = active(record) && decision === 'Accepted';
  const entry = {status: decision, category, actor: employee.name, staffId: employee.id, at: new Date().toISOString()};
  const update = {...record, category, status: decision, release: '',
    notified: record.status === decision && !record.release && record.notified,
    noticeAt: record.status === decision && !record.release ? record.noticeAt : null,
    decisions: [...record.decisions, entry],
    ...(keepBooking ? {} : {payment: 'pending', participating: false, evidence: null})};
  const simulateFailure = app.querySelector('#simulate-save-failure');
  if (simulateFailure.checked || !commitRecord(update)) {
    simulateFailure.checked = false;
    error.textContent = `Could not save. The prior ${displayStatus(record).toLowerCase()} status and booth count are unchanged. Your selection is still here. Select Save decision to retry.`;
    return;
  }
  render('Decision saved', 'The review queue now reflects this decision.', `
    ${notice(record.name + ' · ' + decision,
      decision === 'Accepted' ? `${record.booths} ${plural(record.booths)} reserved · ${stage(record)}` : 'No booths reserved.', 'success')}
    ${panel('Updated market capacity', `<p>${counts().total} of ${marketLimit} booths reserved</p>`)}
    <p class="result-count">Recorded by ${entry.actor} · ${timeLabel(entry.at)}</p>
    ${actions(followUp(record, 'primary'), button('Back to review queue', 'queue'))}`, 3);
}
const paymentOptions = [
  ['pending', 'Awaiting payment'],
  ['verified', 'Payment verified'],
  ['exempt', 'Authorized exemption']
];

function rosterStatus(payment, participating) {
  if (payment === 'pending' && !participating) return 'Verify payment or record an exemption, then confirm participation.';
  if (payment === 'pending') return 'Verify payment or record an authorized exemption.';
  if (!participating) return 'Record the vendor’s participation confirmation.';
  return 'Payment and participation requirements are met.';
}

function followUpPage(saved = false) {
  if (!canAdminister()) return restricted('Booking follow-up', 'Administrative Staff');
  const accepted = record.status === 'Accepted';
  render(record.name, `Application ${record.id} · ${accepted ? 'Manage booking' : 'Update notification'}`, `
    ${saved ? '<p id="booking-saved" class="notice success" role="status" tabindex="-1">Updates saved.</p>' : ''}
    <div class="booking-layout">
      <form id="vendor-follow-up">
        ${panel('Decision notice', `<p class="booking-help">Administrative Staff contact the vendor through the existing communication channel, then mark the decision notice as sent.</p>
          <label class="checkline"><input name="notified" type="checkbox"${record.notified ? ' checked' : ''}> Vendor notified</label>`)}
        ${active(record) ? `<div class="booking-checks">
          ${panel('Payment', `<p class="booking-help">Record the outcome after checking payment externally.</p>
            <label>Payment status<select name="payment">
              ${paymentOptions.map(([value, label]) => `<option value="${value}"${record.payment === value ? ' selected' : ''}>${label}</option>`).join('')}
            </select></label>
            <p class="result-count">Demo amount due: <strong>${money(record.booths * boothFeeCents)} CAD</strong></p>
            <div class="payment-fields" id="payment-evidence">
              <div data-payment="verified">
                <label>Amount received (CAD)<input name="amount" type="number" min="0" step="0.01" value="${record.payment === 'verified' ? escape(record.evidence.amount / 100) : ''}"></label>
                <label>External transaction reference<input name="transaction" maxlength="80" value="${escape(record.evidence?.transaction || '')}"></label>
              </div>
              <div data-payment="exempt">
                <label>Exemption reason<input name="reason" maxlength="160" value="${escape(record.evidence?.reason || '')}"></label>
              </div>
              <label><span id="payment-actor-label">Staff member</span><input name="payment-actor" maxlength="80" value="${escape(employee === demoStaff ? record.evidence?.actor || '' : employee.name)}"${employee === demoStaff ? '' : ' readonly'}></label>
            </div>`)}
          ${panel('Participation', `<p class="booking-help">Record the vendor’s confirmation for this market date.</p>
            <label class="checkline"><input name="participating" type="checkbox"${record.participating ? ' checked' : ''}> Participation confirmed</label>
            <label for="release-booking">Release booth</label>
            <select name="release" id="release-booking">
              <option value="">Keep reservation</option><option>Withdrawn</option><option>Cancelled</option>
            </select>
            <p class="result-count">Saving a withdrawal or cancellation releases the booth and removes the booking from the roster.</p>`)}
        </div>` : ''}
        <p class="error" id="booking-error" role="alert"></p>
        <div class="actions"><button type="submit" class="primary">Save updates</button>${button('Back to review queue', 'queue', 'quiet')}</div>
      </form>
      <aside class="booking-summary" aria-label="Saved application status">
        ${panel(accepted ? 'Booking summary' : 'Application summary', `
          ${badge(displayStatus(record))}
          <dl class="facts">
            ${record.decisions.length ? `<div><dt>Last decision</dt><dd>${escape(record.decisions.at(-1).actor)} · ${timeLabel(record.decisions.at(-1).at)}</dd></div>` : ''}
            <div><dt>Decision notice</dt><dd>${record.notified ? (record.noticeAt ? 'Sent · ' + timeLabel(record.noticeAt) : 'Sent') : 'Due'}</dd></div>
            ${accepted ? `<div><dt>Booth reservation</dt><dd>${record.release ? 'Released' : `${record.booths} ${plural(record.booths)} · ${record.category}`}</dd></div>
            <div><dt>Booth needs</dt><dd>${record.needs}</dd></div>` : ''}
          </dl>
          ${actions(button('Review application', record.id, 'secondary', `aria-label="Review ${record.name}"`))}`)}
        ${record.evidence ? panel('Payment record', `<dl class="facts">
          <div><dt>${record.payment === 'verified' ? 'Verified by' : 'Authorized by'}</dt><dd>${escape(record.evidence.actor)}</dd></div>
          <div><dt>Recorded</dt><dd>${timeLabel(record.evidence.at)}</dd></div>
          ${record.payment === 'verified' ? `<div><dt>Amount checked</dt><dd>${money(record.evidence.amount)} CAD</dd></div><div><dt>Reference</dt><dd>${escape(record.evidence.transaction)}</dd></div>` :
            `<div><dt>Exemption reason</dt><dd>${escape(record.evidence.reason)}</dd></div>`}
          </dl>`) : ''}
        ${active(record) ? panel('Confirmed roster',  `
          <span class="badge ${confirmed(record) ? 'accepted' : 'pending'}">${confirmed(record) ? 'On the roster' : 'Pending confirmation'}</span>
          <p class="booking-help">${rosterStatus(record.payment, record.participating)}</p>
          ${confirmed(record) ? actions(button('View confirmed roster', 'roster', 'secondary')) : ''}`) : ''}
      </aside>
    </div>`);
  if (active(record)) showPaymentFields(record.payment);
  if (saved) app.querySelector('#booking-saved').focus();
}

function roster() {
  if (!canAdminister()) return restricted('Confirmed roster', 'Administrative Staff');
  const rows = records.filter(confirmed);
  render('Confirmed roster', 'Review vendors with verified or exempt payment and confirmed participation.', panel('Eligible vendors', rows.length ? `<ul class="applications">${rows.map(row => `<li><div class="vendor"><strong>${row.name}</strong><span>${row.category} · ${row.needs}</span></div><div class="allocation">${row.booths} ${plural(row.booths)} reserved</div><div class="row-actions">${followUp(row)}</div></li>`).join('')}</ul>` : '<p>No tracked applications meet the roster criteria yet.</p>') + actions(button('Back to review queue', 'queue')), -1, 'roster');
}
app.addEventListener('submit', event => {
  if (event.target.id === 'event-form' || event.target.id === 'staff-add') {
    event.preventDefault();
    saveWorkspaceForm(event.target);
    return;
  }
  if (event.target.id === 'capacity-settings') {
    event.preventDefault();
    saveCapacitySettings(event.target);
    return;
  }
  if (event.target.id !== 'vendor-follow-up') return;
  event.preventDefault();
  const values = new FormData(event.target);
  const error = app.querySelector('#booking-error');
  const notified = values.has('notified');
  const update = {...record, notified, noticeAt: notified ? record.noticeAt || new Date().toISOString() : null};
  if (active(record)) {
    update.release = values.get('release') || '';
    if (!update.release) {
      update.payment = values.get('payment');
      update.participating = values.has('participating');
      update.evidence = null;
      if (update.payment !== 'pending') {
        const actor = employee === demoStaff ? values.get('payment-actor').trim() : employee.name;
        const transaction = String(values.get('transaction') || '').trim();
        const reason = String(values.get('reason') || '').trim();
        const amount = Math.round(Number(values.get('amount')) * 100);
        if (update.payment === 'verified' && (amount !== record.booths * boothFeeCents || !transaction)) {
          error.textContent = 'Enter the exact amount due and the external transaction reference. Leave mismatches awaiting payment.';
          return;
        }
        if (!actor || (update.payment === 'exempt' && !reason)) {
          error.textContent = 'Enter the staff member and, for an exemption, the reason.';
          return;
        }
        const evidence = update.payment === 'verified' ? {actor, staffId:employee.id, transaction, amount} : {actor, staffId:employee.id, reason};
        const unchanged = record.payment === update.payment && Object.entries(evidence).every(([key, value]) => record.evidence?.[key] === value);
        update.evidence = unchanged ? record.evidence : {...evidence, at: new Date().toISOString()};
      }
    }
  }
  if (!commitRecord(update)) {
    error.textContent = 'Could not save these updates. The prior booking and booth count are unchanged. Select Save updates to retry.';
    return;
  }
  followUpPage(true);
});


app.addEventListener('input', event => {
  if (event.target.id === 'search') {
    filters.query = event.target.value;
    showResults();
  }
});
function showPaymentFields(status) {
  const evidence = app.querySelector('#payment-evidence');
  evidence.hidden = status === 'pending';
  app.querySelector('#payment-actor-label').textContent = status === 'exempt' ? 'Exemption authorized by' : 'Payment verified by';
  for (const fields of evidence.querySelectorAll('[data-payment]')) {
    fields.hidden = fields.dataset.payment !== status;
    for (const field of fields.querySelectorAll('input')) field.disabled = fields.hidden;
  }
}

app.addEventListener('change', event => {
  if (event.target.name === 'payment') showPaymentFields(event.target.value);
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
  if (action?.startsWith('event:')) {
    const item = events.find(item => item.id === action.slice(6));
    if (item) selectEvent(item);
    return;
  }
  if (action?.startsWith('profile:')) {
    employee = staff.find(item => item.id === action.slice(8)) || demoStaff;
    staffPage();
    return;
  }
  const selected = records.find(row => row.id === action);
  if (selected) {
    record = selected;
    category = '';
    decision = '';
    manual = false;
    details();
  } else if (action?.startsWith('follow-up:')) {
    record = records.find(row => row.id === action.slice('follow-up:'.length));
    if (record && record.status !== 'Pending') followUpPage();
  } else if (action?.startsWith('filter:')) {
    Object.assign(filters, {query: '', status: action.slice('filter:'.length)});
    queue();
  } else if (action === 'events') eventsPage();
  else if (action === 'staff') staffPage();
  else if (action === 'load-sample') {
    if (!canAdminister() || eventRecord.sample) return;
    const updated = {...eventRecord, sample:true};
    const next = events.map(item => item === eventRecord ? updated : item);
    if (saveList(eventsKey, next, 'sample-error')) {
      events = next;
      selectEvent(updated);
    }
  } else if (action === 'dashboard') dashboard();
  else if (action === 'manage-capacity') manageCapacity();
  else if (action === 'roster') roster();
  else if (action === 'guide') guidePage();
  else if (action === 'queue') queue();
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

function restricted(title, role) {
  render(title, 'Switch employee profiles to continue.', panel('Role required',
    `<p>This action is available to ${role} in the proposed workflow.</p>${actions(button('Switch employee profile', 'staff', 'primary'))}`));
}

function selectEvent(item) {
  eventRecord = item;
  records = readRecords();
  record = undefined;
  Object.assign(filters, {query:'', status:''});
  dashboard();
}

function eventsPage() {
  render('Events', 'Choose a market date or add a new one.', `
    <div class="split">
      ${panel('Event dates', `<ul class="workspace-list">${events.map(item =>
        `<li><strong>${escape(item.name)}</strong><span>${marketDate(item.day)}${item === eventRecord ? ' · Current event' : ''}</span></li>`).join('')}</ul>`)}
      ${canAdminister() ? panel('Add an event', `<form id="event-form" class="workspace-form">
        <label>Market name<input name="name" required maxlength="80" list="market-names"></label>
        <datalist id="market-names">${[...new Set(events.map(item => item.name))].map(name => `<option value="${escape(name)}"></option>`).join('')}</datalist>
        <label>Event date<input name="day" type="date" required></label>
        <label>Overall booth limit<input name="limit" type="number" min="1" step="1" required></label>
        <p id="event-error" class="error" role="alert"></p>
        <button class="primary" type="submit">Add event</button>
      </form>`) : ''}
    </div>`, -1, 'events');
}

function staffPage() {
  render('Employees', 'Switch demo profiles to review the responsibilities of each role.', `
    <div class="split">
      ${panel('Active profile', `${workspacePicker('Employee profile', employee, staff, 'profile', item => item.role)}
        <p class="result-count">Profiles and event data are saved in this browser. Employees can switch roles for the classroom demo.</p>`)}
      ${canAdminister() ? panel('Add an employee profile', `<form id="staff-add" class="workspace-form">
        <label>Display name<input name="name" required maxlength="80"></label>
        <label>Role<select name="role"><option>Market Organizer</option><option>Administrative Staff</option></select></label>
        <p id="staff-error" class="error" role="alert"></p>
        <button class="primary" type="submit">Add employee profile</button>
      </form>`) : ''}
    </div>`, -1, 'staff');
}

function saveList(storageKey, updated, errorId) {
  try {
    localStorage.setItem(workspaceKey(storageKey), JSON.stringify(updated.filter(item => ![originalEvent, winterEvent, demoStaff, demoEmployee].includes(item))));
    return true;
  } catch {
    app.querySelector('#' + errorId).textContent = 'Could not save. Try again.';
    return false;
  }
}

function saveWorkspaceForm(form) {
  const values = new FormData(form);
  if (!canAdminister()) return;
  const name = values.get('name').trim();
  if (form.id === 'staff-add') {
    if (!name) {
      app.querySelector('#staff-error').textContent = 'Enter a display name.';
      return;
    }
    const next = [...staff, {id:crypto.randomUUID(), name, role:values.get('role')}];
    if (saveList(staffKey, next, 'staff-error')) {
      staff = next;
      staffPage();
    }
    return;
  }
  const day = values.get('day');
  const limit = Number(values.get('limit'));
  if (!name || !day || !Number.isSafeInteger(limit) || limit < 1) {
    app.querySelector('#event-error').textContent = 'Enter a market name, date and positive booth limit.';
    return;
  }
  const market = events.find(item => item.name.toLowerCase() === name.toLowerCase());
  if (market && events.some(item => item.name === market.name && item.day === day)) {
    app.querySelector('#event-error').textContent = 'This market already has an event on that date.';
    return;
  }
  const item = {id:crypto.randomUUID(), name:market?.name || name, day, limit, sample:false};
  const next = [...events, item];
  if (saveList(eventsKey, next, 'event-error')) {
    events = next;
    selectEvent(item);
  }
}

document.addEventListener('click', event => {
  for (const picker of app.querySelectorAll('.workspace-picker[open]')) {
    if (!picker.contains(event.target)) picker.open = false;
  }
});

app.addEventListener('keydown', event => {
  const picker = event.target.closest('.workspace-picker[open], .mobile-workspace[open]');
  if (event.key === 'Escape' && picker) {
    picker.open = false;
    picker.querySelector('summary').focus();
  }
});

const resetDialog = document.querySelector('#reset-dialog');
document.querySelector('#reset').addEventListener('click', () => resetDialog.showModal());
document.querySelector('#confirm-reset').addEventListener('click', () => {
  records = fresh();
  Object.assign(filters, {query: '', status: ''});
  try {
    localStorage.removeItem(recordKey());
    localStorage.removeItem(capacityKey());
  } catch {}
  resetDialog.close();
  dashboard();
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

function setAdminView(nextAccount) {
  account = nextAccount;
  const active = account !== null;
  signIn.hidden = active;
  app.hidden = !active;
  document.querySelector('#admin-menu').hidden = !active;
  document.querySelector('#reset').hidden = !active;
  document.querySelector('#skip').href = active ? '#app' : '#sign-in';
  Object.assign(filters, {query: '', status: ''});
  record = undefined;
  category = '';
  decision = '';
  manual = false;
  if (active) {
    const savedEvents = readList(eventsKey);
    const savedStaff = readList(staffKey);
    events = [originalEvent, ...savedEvents];
    staff = [demoStaff, ...savedStaff];
    if (!savedEvents.some(item => item.id === winterEvent.id ||
        (item.name.toLowerCase() === winterEvent.name.toLowerCase() && item.day === winterEvent.day))) {
      events.splice(1, 0, winterEvent);
    }
    if (!savedStaff.some(item => item.id === demoEmployee.id ||
        (item.name.toLowerCase() === demoEmployee.name.toLowerCase() && item.role === demoEmployee.role))) {
      staff.splice(1, 0, demoEmployee);
    }
    eventRecord = originalEvent;
    employee = demoStaff;
    records = readRecords();
    dashboard();
  } else {
    app.replaceChildren();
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
  const enteredAccount = username.value.trim().toLowerCase();
  if (demoAccounts.get(enteredAccount) !== password.value) {
    signInError.textContent = 'The demo username or password is incorrect. Check the credentials in the project report.';
    password.setAttribute('aria-invalid', 'true');
    password.setAttribute('aria-describedby', 'sign-in-error');
    password.focus();
    return;
  }
  try { sessionStorage.setItem(sessionKey, enteredAccount); } catch {}
  signInForm.reset();
  setPasswordVisible(false);
  setAdminView(enteredAccount);
});
document.querySelector('#sign-out').addEventListener('click', () => {
  try { sessionStorage.removeItem(sessionKey); } catch {}
  setAdminView(null);
  username.focus();
});

let savedAccount = null;
try { savedAccount = sessionStorage.getItem(sessionKey); } catch {}
// Keep existing classroom sessions working after the update.
if (savedAccount === 'active') savedAccount = 'admin';
setAdminView(demoAccounts.has(savedAccount) ? savedAccount : null);

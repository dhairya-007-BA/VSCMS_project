'use strict';

const categories = ['Ceramics', 'Home Décor', 'Apparel', 'Jewellery', 'Paper Goods'];
const limits = [6, 6, 7, 6, 7];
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
  ({id, name, description, booths, needs, suggested, category, status}));
function readRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length === seed.length && saved.every((row, i) =>
      row?.id === seed[i][0] && (row.category === '' || categories.includes(row.category)) &&
      ['Pending', 'Accepted', 'Waitlisted', 'Rejected'].includes(row.status) &&
      (row.status !== 'Accepted' || categories.includes(row.category)))) {
      return fresh().map((row, i) => ({...row, category: saved[i].category, status: saved[i].status}));
    }
  } catch {}
  return fresh();
}
let records = readRecords();
let record;
let category;
let manual = false;
let storageFailed = false;
const app = document.querySelector('#app');

function counts(exclude) {
  const values = [...baseline];
  for (const row of records) {
    if (row !== exclude && row.status === 'Accepted') values[categories.indexOf(row.category)] += row.booths;
  }
  return {values, total: values.reduce((sum, value) => sum + value, 0)};
}

function render(title, body) {
  app.innerHTML = `<h1 tabindex="-1">${title}</h1><p class="context">${date}</p>${body}`;
  app.querySelector('h1').focus();
}
const card = (title, content, warning = false) => `<section class="card${warning ? ' warning' : ''}"><h2>${title}</h2><p>${content}</p></section>`;
const button = (label, action, secondary = false) => `<button type="button" data-action="${action}"${secondary ? ' class="secondary"' : ''}>${label}</button>`;
const actions = (...buttons) => `<div class="actions">${buttons.join('')}</div>`;
const statusText = row => row.status === 'Accepted' ? 'Accepted · Awaiting payment' : row.status;

function queue() {
  const {total} = counts();
  render('Review queue', card('Booth capacity', `${total} of 32 booths reserved · ${32-total} available`) +
    records.map(row => `<section class="card row"><div><h2>${row.name} · ${row.id}</h2>
      <p>${row.category || 'Category pending review'} · ${row.booths} booth(s) · ${statusText(row)}</p>
      </div>${button('Review application', row.id).replace('type="button"', `type="button" aria-label="Review ${row.name}"`)}</section>`).join(''));
}
function details() {
  render('Application details', card(record.name + ' · ' + record.id, record.description) +
    card('Booth requirements', `${record.booths} booth(s) · ${record.needs}`) +
    card('Current decision', statusText(record)) +
    actions(button('Review category', 'category'), button('Back to queue', 'queue', true)));
}
function review() {
  render(manual ? 'Manual category review' : 'Category review',
    card('Original application', record.description) +
    (manual ? card('AI unavailable', 'Use the original application to select a category.', true) :
      card('Simulated AI suggestion · ' + record.suggested,
        record.id === 'CC-104' ? 'The suggestion emphasizes the planters. The application also lists ceramic tableware.' : 'Compare the suggested category with the original product description.')) +
    `<section class="card"><label for="category-input">Reviewed category</label><select id="category-input">
    <option value="">Choose a category</option>${categories.map(value =>
      `<option${value === (category || record.category || (manual ? '' : record.suggested)) ? ' selected' : ''}>${value}</option>`).join('')}
    </select><p id="validation" role="alert"></p></section>` +
    actions(button('Check capacity', 'capacity'), button(manual ? 'Show AI suggestion' : 'Simulate AI unavailable', 'manual', true), button('Back', 'details', true)));
}
function capacity() {
  const {values, total} = counts(record);
  const index = categories.indexOf(category);
  const remaining = limits[index] - values[index];
  const full = remaining < record.booths || 32-total < record.booths;
  render('Capacity and selection', card(record.name + ' · ' + category, `${record.booths} booth(s) requested`) +
    card(category + ' capacity', `${values[index]} of ${limits[index]} reserved · ${remaining} available`) +
    card('Overall market capacity', `${total} of 32 reserved · ${32-total} available`) +
    (full ? card('Insufficient booth capacity', 'Review the category, waitlist, or reject this application.', true) :
      card('If accepted', `${values[index]+record.booths} of ${limits[index]} category booths and ${total+record.booths} of 32 market booths will be reserved.`)) +
    actions(...(full ? [] : [button('Save acceptance', 'Accepted')]), button('Save waitlist', 'Waitlisted', !full),
      button('Save rejection', 'Rejected', true), button('Back to review', 'category', true)));
}
function save(status) {
  record.category = category;
  record.status = status;
  try { localStorage.setItem(key, JSON.stringify(records)); } catch { storageFailed = true; }
  render('Decision saved', card(record.name + ' · ' + statusText(record),
    `${category} · ${status === 'Accepted' ? record.booths + ' booth(s) reserved' : 'No booths reserved'}`) +
    card('Updated market capacity', `${counts().total} of 32 booths reserved`) +
    (storageFailed ? card('Session only', 'This browser could not store the decision after a reload.', true) : '') +
    actions(button('Back to updated queue', 'queue')));
}
app.addEventListener('click', event => {
  const action = event.target.closest('button')?.dataset.action;
  const selected = records.find(row => row.id === action);
  if (selected) {
    record = selected;
    category = '';
    manual = false;
    details();
  } else if (action === 'queue') queue();
  else if (action === 'details') details();
  else if (action === 'category') review();
  else if (action === 'manual') {
    category = '';
    manual = !manual;
    review();
  } else if (action === 'capacity') {
    const input = app.querySelector('select');
    category = input.value;
    if (categories.includes(category)) capacity();
    else {
      app.querySelector('#validation').textContent = 'Choose a product category to continue.';
      input.focus();
    }
  } else if (['Accepted', 'Waitlisted', 'Rejected'].includes(action)) save(action);
});
document.querySelector('#reset').addEventListener('click', () => {
  records = fresh();
  storageFailed = false;
  try { localStorage.removeItem(key); } catch {}
  queue();
});
queue();

import { patternFor, siteFrom, siteOf, validLimit } from "./rules.js";

const $ = (id) => document.getElementById(id);
const siteInput = $("site");
const limitInput = $("limit");
const quickButtons = [...document.querySelectorAll("#quick button")];
const rows = new Map();
let sites = [];
let limitEdited = false;

const coveredBy = (site) => siteOf(`https://${site}`, sites);

function say(text) {
  $("result").textContent = text;
}

function fail(id, text, field) {
  $(id).textContent = text;
  field?.setAttribute("aria-invalid", "true");
}

function clear(id, field) {
  $(id).textContent = "";
  field?.removeAttribute("aria-invalid");
}

async function send(message) {
  const status = await chrome.runtime.sendMessage(message);
  if (!status?.sites) throw new Error("No status in the reply");
  render(status);
}

function render({ sites: listed, limit, usedMinutes, topic }) {
  sites = listed;
  clear("load-error");
  $("session").textContent =
    topic === null ? "No session running." : topic ? `Studying ${topic} now.` : "A session is running.";

  for (const button of quickButtons) button.hidden = Boolean(coveredBy(button.dataset.site));
  $("quick").hidden = quickButtons.every((button) => button.hidden);

  // rows are kept, not rebuilt, so a refresh leaves focus where it is
  for (const [site, row] of rows) {
    if (sites.includes(site)) continue;
    row.remove();
    rows.delete(site);
  }
  sites.forEach((site, index) => {
    if (rows.has(site)) return;
    const row = makeRow(site);
    rows.set(site, row);
    $("sites").insertBefore(row, $("sites").children[index] ?? null);
  });
  $("empty").hidden = sites.length > 0;

  if (!limitEdited) limitInput.value = limit ?? "";
  $("used").textContent =
    limit === null ? "No daily limit set." : `${usedMinutes} of ${limit} minutes used today.`;
}

function makeRow(site) {
  const row = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = site;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Remove";
  button.setAttribute("aria-label", `Remove ${site}`);
  button.addEventListener("click", () => remove(site, button));
  row.append(name, button);
  return row;
}

async function remove(site, button) {
  say("");
  clear("site-error", siteInput);
  const index = [...$("sites").children].indexOf(button.parentElement);
  try {
    await send({ type: "remove-site", site });
  } catch {
    fail("site-error", `Couldn't remove ${site}. Try again.`);
    return;
  }
  say(`${site} removed.`);
  if (document.activeElement !== button && document.activeElement !== document.body) return;
  const buttons = $("sites").querySelectorAll("button");
  (buttons[Math.min(index, buttons.length - 1)] ?? siteInput).focus();
}

// permissions.request must be reached with nothing awaited first, or Chrome refuses it
async function add(typed, button) {
  say("");
  clear("site-error", siteInput);
  const site = siteFrom(typed);
  if (!site) {
    fail("site-error", "Enter a site address, like youtube.com. StreakLy itself can't be added.", siteInput);
    siteInput.focus();
    return;
  }
  const cover = coveredBy(site);
  if (cover) {
    say(cover === site ? `${site} is already on your list.` : `Already covered by ${cover}.`);
    return;
  }
  try {
    if (!(await chrome.permissions.request({ origins: [patternFor(site)] }))) {
      fail("site-error", `StreakLy Focus needs access to ${site} to pause it. Nothing was added.`);
      return;
    }
    await send({ type: "add-site", site });
    if (!sites.includes(site)) throw new Error("The site was not saved");
  } catch {
    fail("site-error", `Couldn't add ${site}. Try again.`);
    // access to a site that isn't on the list isn't needed
    if (!sites.includes(site)) chrome.permissions.remove({ origins: [patternFor(site)] }).catch(() => {});
    return;
  }
  say(`${site} added.`);
  if (!button) {
    if (siteInput.value === typed) siteInput.value = "";
  } else if (button.hidden && [button, document.body].includes(document.activeElement)) {
    const after = quickButtons.slice(quickButtons.indexOf(button) + 1);
    ([...after, ...quickButtons].find((b) => !b.hidden) ?? siteInput).focus();
  }
}

for (const button of quickButtons) {
  button.addEventListener("click", () => add(button.dataset.site, button));
}

$("add-form").addEventListener("submit", (event) => {
  event.preventDefault();
  add(siteInput.value);
});

siteInput.addEventListener("input", () => clear("site-error", siteInput));

limitInput.addEventListener("input", () => {
  limitEdited = true;
  clear("limit-error", limitInput);
});

$("limit-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  say("");
  clear("limit-error", limitInput);
  const typed = limitInput.value;
  const minutes = typed === "" ? null : Number(typed);
  // a number field reports unreadable text as empty, which would silently remove the limit
  if (limitInput.validity.badInput || !validLimit(minutes)) {
    fail("limit-error", "Enter whole minutes from 1 to 1440, or leave it empty for no limit.", limitInput);
    limitInput.focus();
    return;
  }
  const wasEdited = limitEdited;
  limitEdited = false;
  try {
    await send({ type: "set-limit", minutes });
  } catch {
    limitEdited = wasEdited;
    fail("limit-error", "Couldn't save the limit. Try again.");
    return;
  }
  say(minutes === null ? "Daily limit removed." : "Daily limit saved.");
});

async function refresh() {
  try {
    await send({ type: "status" });
  } catch {
    fail("load-error", "Couldn't load your settings. Reload this page.");
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
refresh();

// The only writer of storage. Pages ask, this answers; the rules are in rules.js.
import { STREAKLY_ORIGINS, allow, countTime, giveMore, patternFor, pauseFor, readSession, siteFrom, siteOf, studying, usageOn, validLimit } from "./rules.js";

const EMPTY = { sites: [], limit: null, sessions: {}, allowed: {}, usage: null };
const SETTINGS_URL = chrome.runtime.getURL("options.html");

// content scripts could read it otherwise, and they share a process with the listed site
chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

const load = () => chrome.storage.local.get(EMPTY);
const save = (changes) => chrome.storage.local.set(changes);

// one at a time: two tabs checking in together would otherwise undo each other's change
let queue = Promise.resolve();
function inTurn(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

// --- the scripts on listed sites ---

// makes what runs where match the list, less any site Chrome no longer gives access to
async function syncSites(sites) {
  const granted = await Promise.all(sites.map((site) => chrome.permissions.contains({ origins: [patternFor(site)] })));
  const kept = sites.filter((_, i) => granted[i]);
  await save({ sites: kept });
  const old = await chrome.scripting.getRegisteredContentScripts({ ids: ["pause"] });
  if (old.length) await chrome.scripting.unregisterContentScripts({ ids: ["pause"] });
  if (kept.length) {
    await chrome.scripting.registerContentScripts([
      { id: "pause", js: ["pause.js"], matches: kept.map(patternFor), runAt: "document_start" },
    ]);
  }
  return kept;
}

// registered scripts only reach pages opened from now on
async function runInOpenTabs(matches, file) {
  for (const tab of await chrome.tabs.query({ url: matches })) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [file] }).catch(() => {}); // e.g. an error page
  }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  inTurn(async () => {
    const sites = await syncSites((await load()).sites); // an update clears registered scripts
    if (sites.length) await runInOpenTabs(sites.map(patternFor), "pause.js");
    await runInOpenTabs(STREAKLY_ORIGINS.map((origin) => `${origin}/*`), "streakly.js");
  });
  if (reason === "install") chrome.runtime.openOptionsPage();
});
chrome.permissions.onRemoved.addListener(() => {
  inTurn(async () => syncSites((await load()).sites));
});
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// --- messages ---

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const answer = sender.url?.startsWith(SETTINGS_URL)
    ? fromSettings
    : STREAKLY_ORIGINS.includes(sender.origin)
      ? fromStreakly
      : fromSite;
  inTurn(() => answer(message, sender)).then(reply, (error) => {
    console.error(error);
    reply(null);
  });
  return true; // the reply comes later
});

async function fromStreakly({ timer, pomodoro }, { origin }) {
  const { sessions } = await load();
  await save({ sessions: { ...sessions, [origin]: readSession(timer, pomodoro) } });
  return true; // the page sends it again without this
}

async function fromSite({ type, visible }, sender) {
  const now = Date.now();
  const state = await load();
  const site = siteOf(sender.url, state.sites);
  if (!site) return { pause: null }; // taken off the list while the page was open
  const session = studying(state.sessions, now);

  if (type === "back") return leave(sender.tab, state.sites);
  if (type === "allow" && session) state.allowed = allow(state.allowed, session, site, now);
  if (type === "more" && state.limit !== null) state.usage = giveMore(state.usage, state.limit, now);
  // a paused page isn't being used, and a site allowed for studying isn't counted
  if (type === "check" && visible && !session && !pauseFor(state, site, now)) state.usage = countTime(state.usage, now);

  await save({ allowed: state.allowed, usage: state.usage });
  const pause = pauseFor(state, site, now);
  // never the topic: the listed site could find a way to read it
  return pause ? { pause, site, kind: session?.kind, limit: state.limit } : { pause };
}

// to the last used tab in this window that isn't a listed site, else StreakLy
async function leave(from, sites) {
  const others = (await chrome.tabs.query({ windowId: from.windowId })).filter(
    (tab) => tab.id !== from.id && !siteOf(tab.url, sites),
  );
  const last = others.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0];
  const tab = last ?? (await chrome.tabs.query({ url: STREAKLY_ORIGINS.map((origin) => `${origin}/*`) }))[0];
  if (!tab) {
    await chrome.tabs.create({ url: `${STREAKLY_ORIGINS[0]}/today`, windowId: from.windowId });
    return;
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

async function fromSettings({ type, site, minutes }) {
  const { sites } = await load();
  if (type === "add-site" && siteFrom(site) === site && !sites.includes(site)) {
    const kept = await syncSites([...sites, site]);
    if (kept.includes(site)) await runInOpenTabs([patternFor(site)], "pause.js");
  }
  if (type === "remove-site" && sites.includes(site)) {
    await syncSites(sites.filter((s) => s !== site));
    // the site is off the list either way; Chrome refuses when its access was set by the browser's administrator
    await chrome.permissions.remove({ origins: [patternFor(site)] }).catch(() => {});
  }
  if (type === "set-limit" && validLimit(minutes)) {
    await save({ limit: minutes });
  }
  const state = await load();
  const now = Date.now();
  return {
    sites: state.sites,
    limit: state.limit,
    usedMinutes: Math.floor(usageOn(state.usage, now).ms / 60_000),
    topic: studying(state.sessions, now)?.topic ?? null,
  };
}

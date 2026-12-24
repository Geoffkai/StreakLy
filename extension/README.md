# StreakLy Focus

A browser extension for Chrome and Edge that pauses the sites you list while a [StreakLy](https://streakly-ashen-two.vercel.app/) study session is running.

## What it does

- **Pause during a session.** Opening a listed site covers the page and pauses its video and audio. "Back to studying" takes you to the last used tab in that window that isn't a listed site. If there is none, it goes to StreakLy.
- **"This is for studying".** Lets that site through for the rest of the stopwatch session. With Pomodoro, it lasts for the same topic for the rest of the day.
- **Daily limit (optional).** One number of minutes a day for all listed sites together. When it is used up, you can "Leave this site" or take "5 more minutes". Time counts only while the page is visible.
- **Pomodoro breaks.** Sites are not paused for studying during a break, but break time on them counts towards your limit.

Time during a focus block or a stopwatch session does not count towards the limit. A stopwatch that has run for 4 hours no longer counts as a session.

The extension learns about your session from StreakLy open in the same browser. It does not see a session running on your phone or in another browser.

## Install from source

You need Chrome or Edge, version 121 or later. There is no build step.

1. Get the code.

   ```bash
   git clone https://github.com/Geoffkai/StreakLy.git
   ```

2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the `extension` folder.

The settings page opens. Add the sites that distract you, and allow access to each one when the browser asks.

To open the settings later, click the StreakLy Focus icon in the toolbar. It may be inside the extensions menu. You can also open **Details** on the extensions page and choose the extension options.

After you change the code or pull an update, click the reload button on the extension's card.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Keeps your settings and today's minutes. |
| `scripting` | Adds the pause script to the sites you list. |
| StreakLy's address and `http://localhost:5173` | Reads the running timer from StreakLy. The localhost entry is for development. |
| Each listed site | Shows the pause there. Asked only when you add the site, and given up when you remove it. |

The manifest lists `*://*/*` under `optional_host_permissions`. This lets the extension ask for any site you type. It does not give access by itself.

## Privacy

Everything stays in your browser, in the extension's local storage. The extension makes no network requests and keeps no browsing history.

This is everything it stores:

| Key | Contents |
| --- | --- |
| `sites` | The sites on your list. |
| `limit` | Your daily limit in minutes, or nothing. |
| `sessions` | For each StreakLy address, the running timer: its type, start time, topic id and topic name (first 200 characters). Empty when nothing is running or during a break. |
| `allowed` | The sites you marked "This is for studying", with the session or the topic and day they belong to. Entries from earlier days are dropped the next time you mark a site. |
| `usage` | The date, the time spent on listed sites that day, any extra minutes you took, and the time of the last check. There is one total, not a time for each site. |

The pause never shows the topic, because the listed site might find a way to read it. Listed sites can tell that a pause is showing.

On StreakLy, the extension reads two entries from the page's storage, `streakly.timer` and `streakly.pomodoro`, and nothing else.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Name, permissions and entry points. |
| `rules.js` | The rules: which sites match, when to pause, how time counts. No browser APIs. |
| `background.js` | Service worker. The only code that writes storage. |
| `streakly.js` | Runs on StreakLy and reports the running timer. |
| `pause.js` | Runs on listed sites and draws the pause. |
| `options.html`, `options.css`, `options.js` | Settings page. |
| `icons/` | Extension icons. |
| `rules.test.js` | Tests for `rules.js`. |
| `package.json` | The test script. |

## Run the tests

You need Node.js. There is nothing to install.

```bash
cd extension
node --test
```

The tests cover `rules.js` only. The service worker, the content scripts and the settings page have no automated tests.

## Use your own copy of StreakLy

The address is in two files. Change it in both.

- `manifest.json`: in `host_permissions` and in `content_scripts.matches`.
- `rules.js`: in `STREAKLY_ORIGINS`. Write it without a path or a trailing slash. The first entry is the one "Back to studying" opens when no StreakLy tab is open.

`rules.test.js` also uses the current address, so update `APP` and the `vercel.app` case there too. Then reload the extension.

## Publish to the Chrome Web Store

Publishing needs the owner's Chrome Web Store developer account, a privacy policy, and a reason for each permission. The store asks for the policy even though everything stays in the browser.

Before you upload, remove the `localhost` entries from `manifest.json` (`host_permissions` and `content_scripts.matches`) and from `STREAKLY_ORIGINS` in `rules.js`.

## Known limits

- After you turn the extension off and on again, reload the StreakLy and listed tabs that were already open.
- Not tested in Edge yet.
- Not tested with a screen reader yet.
- The pause is a nudge, not a lock. You can let a site through, take more minutes, or turn the extension off.
- A site's own pop-up, such as a toast or mini-player, can show on top of the pause.
- Videos from a listed site that are embedded in other pages are not paused.
- It does not run in private windows unless you allow that on the extension's details page.
- Firefox is not supported.

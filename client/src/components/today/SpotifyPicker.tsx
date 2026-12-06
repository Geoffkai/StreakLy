import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowSquareOutIcon, MusicNotesIcon } from "@phosphor-icons/react";
import { NIGHT_QUIET } from "./shared";
import { getSnapshot, registerSpotify, setSpotify, setSpotifyPlaying, subscribe } from "../../lib/sound/engine";
import {
  DEFAULT_PLAYLISTS,
  loadIframeApi,
  parseSpotifyLink,
  toOpenUrl,
  toUri,
  type SpotifyController,
  type SpotifyItem,
} from "../../lib/sound/spotify";

const CHIP =
  "min-h-11 cursor-pointer rounded-full border border-night-3 bg-night px-4 text-sm font-bold text-moon transition hover:bg-night-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-night aria-pressed:border-moon aria-pressed:bg-moon aria-pressed:text-night";
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-night";

const sameItem = (a: SpotifyItem | null, b: SpotifyItem) => !!a && a.type === b.type && a.id === b.id;

type Embed = "idle" | "loading" | "ready" | "failed";

// the embed itself is created only after the first "Play here", so the spotify script never loads for people who don't use it
export default function SpotifyPicker() {
  const { prefs } = useSyncExternalStore(subscribe, getSnapshot);
  const item = prefs.spotify;
  const [link, setLink] = useState("");
  const [embed, setEmbed] = useState<Embed>("idle");
  const host = useRef<HTMLDivElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const controller = useRef<SpotifyController | null>(null);
  const mounted = useRef(false);

  function teardown() {
    registerSpotify(null); // also clears the playing flag
    controller.current?.destroy();
    controller.current = null;
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      teardown();
    };
  }, []);

  // stops the music and takes the player (and its many tab stops) out of the panel
  function closePlayer() {
    teardown();
    host.current?.replaceChildren();
    setEmbed("idle");
  }

  const linkError = link.trim() !== "" && parseSpotifyLink(link) === null;
  const preset = DEFAULT_PLAYLISTS.find((p) => sameItem(item, p.item));

  function choose(next: SpotifyItem) {
    setSpotify(next);
    controller.current?.loadUri(toUri(next));
  }

  function onLink(value: string) {
    setLink(value);
    const parsed = parseSpotifyLink(value);
    if (parsed) choose(parsed);
  }

  async function playHere() {
    if (!item || !host.current || embed === "loading") return;
    setEmbed("loading");
    try {
      const api = await loadIframeApi();
      if (!mounted.current || !host.current) return;
      // the api swaps this element for the iframe, so react never owns the node it replaces
      const slot = document.createElement("div");
      host.current.appendChild(slot);
      api.createController(slot, { uri: toUri(item), width: "100%", height: 152 }, (created) => {
        if (!mounted.current) return created.destroy();
        controller.current = created;
        registerSpotify(created);
        created.addListener("playback_update", (e) => setSpotifyPlaying(!e.data.isPaused));
        // the pick may have changed while the embed loaded
        const latest = getSnapshot().prefs.spotify;
        if (latest && !sameItem(latest, item)) created.loadUri(toUri(latest));
        // the api's iframe has no title, so screen readers would announce it unnamed
        const frame = host.current?.querySelector("iframe");
        frame?.setAttribute("title", "Spotify player");
        // the button turns into "Close player"; hand keyboard focus to the player itself
        if (document.activeElement === playButton.current) frame?.focus();
        setEmbed("ready");
      });
    } catch {
      if (mounted.current) setEmbed("failed");
    }
  }

  return (
    <section aria-labelledby="focus-spotify-label" className="px-4 py-3 text-moon">
      <div className="flex items-center gap-3">
        <span aria-hidden className="shrink-0 text-[21px] text-dusk">
          <MusicNotesIcon />
        </span>
        <span className="min-w-0 flex-1 text-[15px] font-semibold break-words">
          <span id="focus-spotify-label">Spotify</span>
          <small className="block text-[12.5px] font-medium text-dusk">Pick a playlist or paste a link</small>
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Spotify playlists">
        {DEFAULT_PLAYLISTS.map((p) => (
          <button
            key={p.item.id}
            type="button"
            aria-pressed={sameItem(item, p.item)}
            onClick={() => choose(p.item)}
            className={CHIP}
          >
            {p.label}
          </button>
        ))}
      </div>

      <label htmlFor="focus-spotify-link" className="mt-3 block text-[13px] font-semibold text-moon">
        Paste a Spotify link
      </label>
      <input
        id="focus-spotify-link"
        type="url"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder="open.spotify.com/playlist/..."
        value={link}
        aria-invalid={linkError}
        aria-describedby={linkError ? "focus-spotify-error" : undefined}
        onChange={(e) => onLink(e.target.value)}
        className={`mt-1 h-11 w-full min-w-0 rounded-xl border border-dusk bg-night px-3 text-sm font-medium text-moon placeholder:text-dusk ${FOCUS_RING}`}
      />
      {linkError && (
        <p id="focus-spotify-error" className="mt-1 text-[12.5px] font-semibold text-ember-night">
          That isn't a Spotify playlist, album or track link.
        </p>
      )}
      {item && !preset && <p className="mt-1 text-[12.5px] font-medium text-dusk">Selected: your {item.type}</p>}

      {item && (
        <div className="mt-3 flex flex-wrap gap-2">
          {/* one button for play and close, so keyboard focus is never dropped to the page */}
          <button
            ref={playButton}
            type="button"
            aria-disabled={embed === "loading"}
            onClick={embed === "ready" ? closePlayer : playHere}
            className={`${NIGHT_QUIET} ${FOCUS_RING}`}
          >
            {embed === "ready" ? "Close player" : "Play here"}
          </button>
          <a
            href={toOpenUrl(item)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${NIGHT_QUIET} no-underline ${FOCUS_RING}`}
          >
            Listen on Spotify
            <span aria-hidden className="text-base">
              <ArrowSquareOutIcon />
            </span>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      )}

      {/* always mounted: a live region inserted together with its text is often not announced */}
      <p role="status" className={embed === "loading" ? "mt-2 text-[12.5px] font-medium text-dusk" : "sr-only"}>
        {embed === "loading" ? "Loading Spotify..." : ""}
      </p>
      {embed === "failed" && (
        <p role="alert" className="mt-2 text-[12.5px] font-semibold text-ember-night">
          Couldn't load Spotify. Check your connection and press Play here to try again.
        </p>
      )}
      {/* reserves the embed's height as soon as it is requested so nothing below jumps */}
      <div ref={host} className={`mt-3 overflow-hidden rounded-xl ${embed === "loading" || embed === "ready" ? "min-h-38" : "hidden"}`} />

      <p className="mt-3 text-[12.5px] font-medium text-dusk">
        Full songs play if you're logged into Spotify in this browser; otherwise you'll hear previews. Music here stops
        when you leave Today or switch between Timer and Pomodoro.
      </p>
    </section>
  );
}

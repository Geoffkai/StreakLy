// spotify link parsing and the embed iframe api loader

export type SpotifyItem = { type: "playlist" | "album" | "track"; id: string };

const URI_RE = /^spotify:(playlist|album|track):([A-Za-z0-9]{22})$/;
// host must be exactly open.spotify.com; the optional intl segment is a locale prefix like intl-es
const URL_RE =
  /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(playlist|album|track)\/([A-Za-z0-9]{22})\/?(?:[?#].*)?$/;

export function parseSpotifyLink(input: string): SpotifyItem | null {
  const text = input.trim();
  const match = URI_RE.exec(text) ?? URL_RE.exec(text);
  if (!match) return null;
  return { type: match[1] as SpotifyItem["type"], id: match[2] };
}

export function toUri(item: SpotifyItem): string {
  return `spotify:${item.type}:${item.id}`;
}

export function toOpenUrl(item: SpotifyItem): string {
  return `https://open.spotify.com/${item.type}/${item.id}`;
}

export const DEFAULT_PLAYLISTS: { label: string; item: SpotifyItem }[] = [
  { label: "Deep focus", item: { type: "playlist", id: "37i9dQZF1DWZeKCadgRdKQ" } },
  { label: "Lofi", item: { type: "playlist", id: "37i9dQZF1DWWQRwui0ExPn" } },
  { label: "Piano", item: { type: "playlist", id: "37i9dQZF1DX4sWSpwq3LiO" } },
];

export type SpotifyPlaybackUpdate = {
  data: { isPaused: boolean; isBuffering: boolean; duration: number; position: number };
};

export interface SpotifyController {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  destroy(): void;
  addListener(event: "ready", cb: () => void): void;
  addListener(event: "playback_update", cb: (e: SpotifyPlaybackUpdate) => void): void;
}

export interface SpotifyIframeApi {
  createController(
    element: HTMLElement,
    options: { uri?: string; width?: number | string; height?: number | string },
    callback: (controller: SpotifyController) => void,
  ): void;
}

const IFRAME_API_SRC = "https://open.spotify.com/embed/iframe-api/v1";

let apiPromise: Promise<SpotifyIframeApi> | null = null;

// document and window are only touched inside the call so this module imports cleanly in node
export function loadIframeApi(): Promise<SpotifyIframeApi> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<SpotifyIframeApi>((resolve, reject) => {
    (window as unknown as { onSpotifyIframeApiReady: (api: SpotifyIframeApi) => void }).onSpotifyIframeApiReady =
      resolve;
    const script = document.createElement("script");
    script.src = IFRAME_API_SRC;
    script.async = true;
    script.onerror = () => {
      script.remove();
      apiPromise = null; // allow a retry after a network failure
      reject(new Error("could not load the spotify embed"));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

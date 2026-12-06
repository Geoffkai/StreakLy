import { describe, expect, it } from "vitest";
import { DEFAULT_PLAYLISTS, parseSpotifyLink, toOpenUrl, toUri } from "./spotify";

const ID = "37i9dQZF1DWZeKCadgRdKQ";
const ALBUM = "4aawyAB9vmqN3uQ7FjRGTy";

describe("parseSpotifyLink", () => {
  it("parses a playlist url and drops the query string", () => {
    expect(parseSpotifyLink(`https://open.spotify.com/playlist/${ID}?si=abc123`)).toEqual({
      type: "playlist",
      id: ID,
    });
  });

  it("parses a url without a scheme and with an intl segment", () => {
    expect(parseSpotifyLink(`open.spotify.com/intl-es/album/${ALBUM}`)).toEqual({
      type: "album",
      id: ALBUM,
    });
  });

  it("parses a spotify uri and trims whitespace", () => {
    expect(parseSpotifyLink(`  spotify:track:${ALBUM}\n`)).toEqual({ type: "track", id: ALBUM });
  });

  it("accepts a fragment, a trailing slash and plain http (same item, no security difference)", () => {
    const item = { type: "playlist", id: ID };
    expect(parseSpotifyLink(`https://open.spotify.com/playlist/${ID}#top`)).toEqual(item);
    expect(parseSpotifyLink(`https://open.spotify.com/playlist/${ID}/`)).toEqual(item);
    expect(parseSpotifyLink(`http://open.spotify.com/playlist/${ID}`)).toEqual(item);
  });

  it("rejects everything else", () => {
    const bad = [
      "",
      `https://evil.com/playlist/${ID}`,
      `https://open.spotify.com.evil.com/playlist/${ID}`,
      `https://open.spotify.com@evil.com/playlist/${ID}`,
      "javascript:alert(1)",
      `spotify:episode:${ID}`,
      `https://open.spotify.com/show/${ID}`,
      "https://open.spotify.com/playlist/short",
      `https://open.spotify.com/playlist/${ID}x`,
      `spotify:playlist:${ID.slice(0, 21)}!`,
    ];
    for (const input of bad) expect(parseSpotifyLink(input), input).toBeNull();
  });
});

describe("toUri / toOpenUrl", () => {
  it("round-trips through the parser", () => {
    const item = { type: "playlist" as const, id: ID };
    expect(toUri(item)).toBe(`spotify:playlist:${ID}`);
    expect(toOpenUrl(item)).toBe(`https://open.spotify.com/playlist/${ID}`);
    expect(parseSpotifyLink(toUri(item))).toEqual(item);
    expect(parseSpotifyLink(toOpenUrl(item))).toEqual(item);
  });
});

describe("DEFAULT_PLAYLISTS", () => {
  it("has three valid playlists", () => {
    expect(DEFAULT_PLAYLISTS.map((p) => p.label)).toEqual(["Deep focus", "Lofi", "Piano"]);
    for (const { item } of DEFAULT_PLAYLISTS) expect(parseSpotifyLink(toUri(item))).toEqual(item);
  });
});

"use client";
import { useEffect, useRef } from "react";

// Spotify's official embed, driven by its iFrame API so the anthem starts by
// itself the first time someone opens the Crew tab in a session. Opening the
// tab is a tap, which is what browsers need before they allow sound. Listeners
// who aren't logged in to Spotify in that browser hear a 30-second preview.
type Controller = { play: () => void; addListener: (e: string, cb: () => void) => void; destroy?: () => void };
type IFrameAPI = { createController: (el: HTMLElement, o: object, cb: (c: Controller) => void) => void };
declare global {
  interface Window { onSpotifyIframeApiReady?: (api: IFrameAPI) => void; __spotifyApi?: IFrameAPI; __spotifyWaiters?: ((a: IFrameAPI) => void)[] }
}

function withApi(cb: (api: IFrameAPI) => void) {
  if (window.__spotifyApi) return cb(window.__spotifyApi);
  (window.__spotifyWaiters ||= []).push(cb);
  if (document.getElementById("spotify-iframe-api")) return;
  window.onSpotifyIframeApiReady = (api) => { window.__spotifyApi = api; (window.__spotifyWaiters || []).splice(0).forEach((f) => f(api)); };
  const s = document.createElement("script");
  s.id = "spotify-iframe-api"; s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true;
  document.body.appendChild(s);
}

export default function Anthem({ track, once = true }: { track: string; once?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let ctrl: Controller | null = null, alive = true;
    withApi((api) => {
      if (!alive || !host.current) return;
      const el = document.createElement("div"); host.current.replaceChildren(el);
      api.createController(el, { uri: `spotify:track:${track}`, width: "100%", height: 80 }, (c) => {
        ctrl = c;
        c.addListener("ready", () => {
          const key = `anthem-played-${track}`;
          let played = false; try { played = sessionStorage.getItem(key) === "1"; } catch {}
          if (once && played) return;
          c.play();
          try { sessionStorage.setItem(key, "1"); } catch {}
        });
      });
    });
    return () => { alive = false; try { ctrl?.destroy?.(); } catch {} };
  }, [track, once]);
  // On iPhone the embed can't see a Spotify login (Safari blocks it), so it plays 30 seconds. The app plays it in full.
  return (
    <>
      <div className="spotify" ref={host} aria-label="Crew anthem player" />
      <a className="btn ghost small anthem-full" href={`https://open.spotify.com/track/${encodeURIComponent(track)}`} target="_blank" rel="noopener noreferrer">▶ Play the full song in Spotify</a>
    </>
  );
}

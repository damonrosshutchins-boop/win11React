import React from "react";
import { useSelector } from "react-redux";
import { ToolBar } from "../../../utils/general";

import "./assets/spotify.scss";

// Spotify opens the real web player (open.spotify.com) through the Seuss proxy
// in a full-window frame. The proxy worker blocks Spotify's ad hosts and
// ad-audio paths before requests reach the relay, and adds a small page style
// that hides its ad slots and Premium upsell banners (see public/search/sw.js).
// Closing this window (or shutting down the PC) removes the player frame,
// which stops the music.
const SPOTIFY_PAGE = `${import.meta.env.BASE_URL}search/spotify.html`;

export const Spotify = () => {
  const wnapp = useSelector((state) => state.apps.spotify);
  const booted = useSelector((state) => state.wallpaper.booted);
  if (!wnapp) return null;
  const active = !wnapp.hide && booted;

  return (
    <div
      className="spotify floatTab dpShad"
      data-size={wnapp.size}
      data-max={wnapp.max}
      style={{
        ...(wnapp.size == "cstm" ? wnapp.dim : null),
        zIndex: wnapp.z,
      }}
      data-hide={wnapp.hide}
      id={wnapp.icon + "App"}
    >
      <ToolBar
        app={wnapp.action}
        icon={wnapp.icon}
        size={wnapp.size}
        name="Spotify Music"
        invert
      />
      <div className="windowScreen flex flex-col" data-dock="true">
        {active ? (
          <div className="restWindow flex-grow flex flex-col">
            <div className="flex-grow overflow-hidden">
              <iframe
                id="spotifyFrame"
                title="Spotify"
                src={SPOTIFY_PAGE}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
                className="w-full h-full"
                frameBorder="0"
              ></iframe>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

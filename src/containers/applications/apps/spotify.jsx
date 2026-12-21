import React from "react";
import { useSelector } from "react-redux";
import { ToolBar } from "../../../utils/general";

import "./assets/spotify.scss";

// Spotify is a self-contained web player bundled under public/spotify.
// It plays 30-second Apple Music previews, or full songs with a Spotify login.
// The encrypted-media permission lets Spotify's web player code play songs.
// Closing this window (or shutting down the PC) removes the player frame,
// which stops the music.
const SPOTIFY_PAGE = `${import.meta.env.BASE_URL}spotify/index.html`;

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
                id="spotifyClone"
                title="Spotify"
                src={SPOTIFY_PAGE}
                allow="autoplay; encrypted-media"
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

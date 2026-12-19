import React from "react";
import { useSelector } from "react-redux";
import { ToolBar, LazyComponent } from "../../../utils/general";

import "./assets/spotify.scss";

// Spotify is the static SpotifyClone app by Shubham Singh
// (https://github.com/shubhamsinghshubham777/SpotifyClone, commit b4bbfa0),
// built from its wasmJsBrowserDistribution output and bundled under
// public/spotify.
const SPOTIFY_PAGE = `${import.meta.env.BASE_URL}spotify/index.html`;

export const Spotify = () => {
  const wnapp = useSelector((state) => state.apps.spotify);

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
        <LazyComponent show={!wnapp.hide}>
          <div className="restWindow flex-grow flex flex-col">
            <div className="flex-grow overflow-hidden">
              <iframe
                id="spotifyClone"
                title="Spotify"
                src={SPOTIFY_PAGE}
                allow="autoplay"
                className="w-full h-full"
                frameBorder="0"
              ></iframe>
            </div>
          </div>
        </LazyComponent>
      </div>
    </div>
  );
};

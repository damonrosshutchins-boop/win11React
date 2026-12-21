import React from "react";
import { useSelector } from "react-redux";
import { ToolBar } from "../../utils/general";
import { gamePlayerUrl } from "../../utils/gameProxy.js";

export const IFrame = (props) => {
  const wnapp = useSelector((state) => state.apps[props.icon]);
  if (!wnapp) return null;
  var data = wnapp.data;
  // Store games keep their own site URL and open through the proxy player,
  // which loads the original site with all traffic relayed. Other apps embed
  // their URL directly.
  var proxied = wnapp.gameProxy === true;
  var allowGame = proxied || data.allowGamePermissions === true;
  var base = import.meta.env.BASE_URL || "/";
  // Store games load through the proxy player unless the entry names a local
  // frame page. A direct game needs that page when its own site cannot be
  // framed under the desktop's cross-origin isolation, such as a game hosted
  // on this same site outside the service worker scope.
  var src = proxied
    ? gamePlayerUrl(data.url)
    : data.framePage
      ? base + data.framePage
      : data.url;
  // Under the app's credentialless COEP, a cross-origin Store app iframe must
  // opt into a credentialless context to load. Same-origin pages and proxied
  // players keep the normal context so Blender can inherit isolation.
  var external = false;
  try {
    external = new URL(src, window.location.href).origin !== window.location.origin;
  } catch (e) {
    external = false;
  }

  return wnapp.hide ? null : (
    <div
      data-size={wnapp.size}
      className={
        "floatTab dpShad " +
        (data.invert != true ? "lightWindow" : "darkWindow")
      }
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
        name={wnapp.name}
        invert={data.invert == true ? true : null}
        noinvert
      />
      <div className="windowScreen flex flex-col" data-dock="true">
        <div className="restWindow flex-grow flex flex-col">
          <div className="flex-grow overflow-hidden">
            <iframe
              src={src}
              credentialless={external && !proxied ? "" : undefined}
              allow={
                allowGame
                  ? "camera; microphone; autoplay; fullscreen; gamepad; clipboard-write; encrypted-media; picture-in-picture; cross-origin-isolated"
                  : "camera;microphone"
              }
              allowFullScreen={allowGame}
              className="w-full h-full"
              frameborder="0"
            ></iframe>
          </div>
        </div>
      </div>
    </div>
  );
};

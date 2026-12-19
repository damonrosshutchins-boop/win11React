import React, { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { ToolBar } from "../../../utils/general";
import { prepareSearchFrame } from "../../../utils/crossOriginIsolation.js";

// The Browser app is the bundled Seuss Search v3 page (public/search). It is a
// search-driven browser: queries start at DuckDuckGo (then Bing and Mojeek) and
// pages load through a Wisp relay with Scramjet and two proxy engines, libcurl
// and Epoxy. The page registers its own service worker under /search/, so it
// works beside the Windows 11 PWA worker.
const SEARCH_PAGE = `${import.meta.env.BASE_URL}search/index.html`;

export const EdgeMenu = () => {
  const wnapp = useSelector((state) => state.apps.edge);
  const dispatch = useDispatch();
  // Load the search page the first time the window opens, then keep it
  // mounted while the window is minimized so the current page is not lost.
  const [opened, setOpened] = useState(!wnapp.hide);
  const [src, setSrc] = useState(SEARCH_PAGE);
  const [workerReady, setWorkerReady] = useState(false);

  useEffect(() => {
    if (!wnapp.hide) setOpened(true);
  }, [wnapp.hide]);

  // Make sure an older search worker cannot block the Browser frame; a fresh
  // profile renders at once and lets the root worker serve the first page.
  useEffect(() => {
    if (wnapp.hide) return undefined;
    let live = true;
    prepareSearchFrame().finally(() => {
      if (live) setWorkerReady(true);
    });
    return () => {
      live = false;
    };
  }, [wnapp.hide]);

  // "Search online" in the Start menu and `start <url|query>` in Terminal send
  // a URL or a query here through EDGELINK. The search page accepts either in
  // ?q= and decides between a direct visit and a web search.
  useEffect(() => {
    if (!wnapp.url) return;
    setOpened(true);
    setSrc(
      `${SEARCH_PAGE}?q=${encodeURIComponent(wnapp.url)}&go=${Date.now()}`
    );
    dispatch({ type: "EDGELINK" });
  }, [wnapp.url]);

  return (
    <div
      className="edgeBrowser floatTab dpShad"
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
        name="Browser"
        float
      />
      <div className="windowScreen flex flex-col" data-dock="true">
        <div className="restWindow flex-grow flex flex-col">
          <div className="flex-grow overflow-hidden">
            {opened && workerReady ? (
              <iframe
                id="seussSearch"
                title="Seuss Search"
                src={src}
                allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; gamepad; cross-origin-isolated"
                allowFullScreen
                className="w-full h-full"
                frameBorder="0"
              ></iframe>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

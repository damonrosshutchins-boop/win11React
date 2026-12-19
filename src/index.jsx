import React, { Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import store from "./reducers";
import { Provider } from "react-redux";
import {
  ensureIsolatedOnStartup,
  ensureSearchWorker,
} from "./utils/crossOriginIsolation.js";

ensureIsolatedOnStartup();
ensureSearchWorker();

const root = createRoot(document.getElementById("root"));

root.render(
  <Suspense
    fallback={
      <div id="sus-fallback">
        <h1>Loading</h1>
      </div>
    }
  >
    <Provider store={store}>
      <App />
    </Provider>
  </Suspense>,
);

import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/literata";
import App from "./App";
import { ViewGuard } from "./components/ui";
import { dicts } from "./i18n";
import { storedLang } from "./persisted";
import "./styles.css";

const t = dicts[storedLang()];

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* the last net: an error anywhere else never leaves the window blank */}
    <ViewGuard at="" message={t.appFailed} back={t.appFailedReload} onBack={() => window.location.reload()}>
      <App />
    </ViewGuard>
  </React.StrictMode>,
);

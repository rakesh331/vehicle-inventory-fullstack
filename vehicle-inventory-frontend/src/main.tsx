import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./styles.css";

async function startApp() {
  if (import.meta.env.DEV) {
    const { worker } = await import("./mocks/browser");
    await worker.start({ onUnhandledRequest: "bypass" });
  }

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void startApp().catch((error: unknown) => {
  console.error("Failed to start the vehicle inventory app.", error);
});

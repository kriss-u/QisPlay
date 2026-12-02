import { ChakraProvider } from "@chakra-ui/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ColorModeProvider } from "./app/ColorModeProvider";
import { SettingsProvider } from "./app/SettingsProvider";
import { system } from "./app/system";
import { DialogProvider, Toaster } from "./components/dialogs";
import "./index.css";
import { registerSaveWorker } from "./workspace/backgroundSave";

registerSaveWorker();

/** Fades out the loading splash in index.html once the app has painted. */
function hideSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      splash.classList.add("qp-leave");
      setTimeout(() => splash.remove(), 500);
    }),
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ChakraProvider value={system}>
      <ColorModeProvider>
        <SettingsProvider>
          <DialogProvider>
            <App />
            <Toaster />
          </DialogProvider>
        </SettingsProvider>
      </ColorModeProvider>
    </ChakraProvider>
  </StrictMode>,
);
hideSplash();

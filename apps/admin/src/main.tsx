import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiClientContext } from "@nepchat/hooks";
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-500.css";
import "@fontsource/noto-sans/latin-600.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-700.css";
import "@nepchat/design-system/tokens.css";
import "./styles/global.css";
import { App } from "./App";
import { apiClient } from "./lib/api-client";
import { AdminGate } from "./features/auth/AdminIdentity";

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Root element #root is missing from index.html");
}

const queryClient = new QueryClient();

createRoot(rootElement).render(
  <StrictMode>
    <ApiClientContext.Provider value={apiClient}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AdminGate>
            <App />
          </AdminGate>
        </BrowserRouter>
      </QueryClientProvider>
    </ApiClientContext.Provider>
  </StrictMode>,
);

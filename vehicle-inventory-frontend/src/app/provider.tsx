import { ApolloProvider } from "@apollo/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import type { ReactNode } from "react";
import { apolloClient } from "../lib/apollo";

const theme = createTheme({
  palette: {
    primary: { main: "#356556" },
    background: { default: "#f5f6f5" },
  },
  shape: { borderRadius: 8 },
});

export function AppProvider({ children }: { children: ReactNode }) {
  return (
    <ApolloProvider client={apolloClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ApolloProvider>
  );
}

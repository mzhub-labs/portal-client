import { defineConfig } from "vitest/config";
import dts from "vite-plugin-dts";
import { resolve } from "path";

const optionalDeps = [
  "socket.io-client",
  "@xenova/transformers",
  "@mzhub/react",
  "react",
  "react-dom",
  "react/jsx-runtime",
];

export default defineConfig({
  plugins: [
    dts({
      insertTypesEntry: true,
      rollupTypes: true,
    }),
  ],
  build: {
    lib: {
      entry: {
        "portal-client": resolve(__dirname, "src/index.ts"),
        "integrations/synapse": resolve(
          __dirname,
          "src/integrations/synapse.tsx"
        ),
      },
      formats: ["es", "cjs"],
    },
    rollupOptions: {
      external: optionalDeps,
      output: {
        globals: {
          "socket.io-client": "io",
          react: "React",
          "react-dom": "ReactDOM",
          "react/jsx-runtime": "jsxRuntime",
        },
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
  },
});

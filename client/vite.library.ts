import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

// Library build for the Web MCP site: emitted into ../../inspector-v1/dist
// (the @mcp/inspector-v1 workspace package) and mounted at /inspector-v1.
// https://vitejs.dev/config/
export default defineConfig({
  define: {
    "import.meta.env.VITE_INSPECTOR_BASE_PATH": JSON.stringify(
      process.env.VITE_INSPECTOR_BASE_PATH ?? "/inspector-v1",
    ),
  },
  plugins: [react(), dts()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    emptyOutDir: true,
    outDir: path.resolve(__dirname, "../../inspector-v1/dist"),
    lib: {
      entry: path.resolve(__dirname, "./src/lib.ts"),
      name: "InspectorApp",
      formats: ["es"],
      fileName: "index",
    },
    minify: false,
    rollupOptions: {
      external: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        // prismjs is bundled so hosts need not provide it.
      ],
      // output: {
      //   manualChunks: undefined,
      // },
    },
  },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: {
    /* The staff app is one big, deliberately lazy-loaded chunk (see src/main.jsx);
       the default 500 kB warning would fire on every build and teach people to
       ignore warnings. */
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        /* Libraries change far less often than the shop's own code. Keeping them in
           their own files means a phone re-downloads only the part that changed
           after a deploy. html2canvas and jsPDF are loaded on demand (DocViewer.jsx)
           and get their own chunks automatically. */
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("lucide-react")) return "icons";
          return undefined;
        },
      },
    },
  },
});

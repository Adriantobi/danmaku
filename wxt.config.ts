import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
    server: {
      cors: { origin: "*" },
    },
  }),
  webExt: {
    disabled: true,
  },
  manifest: {
    host_permissions: ["https://youtube.com/*"],
    sandbox: {
      pages: ["sandbox.html"],
    },
    content_security_policy: {
      extension_pages:
        "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
      sandbox:
        "sandbox allow-scripts allow-modals; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:;",
    },
    web_accessible_resources: [
      {
        resources: ["sandbox.html"],
        matches: ["*://*/*"],
      },
      {
        resources: [
          "/ort-wasm-simd-threaded.wasm",
          "/ort-wasm-simd-threaded.mjs",
          "/rvm_mobilenetv3_fp32.onnx",
        ],
        matches: ["*://*/*"],
      },
    ],
  },
});

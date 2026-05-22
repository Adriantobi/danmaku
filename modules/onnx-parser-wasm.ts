import { resolve } from "node:path";
import { defineWxtModule } from "wxt/modules";

export default defineWxtModule((wxt) => {
  wxt.hook("build:publicAssets", (_, assets) => {
    assets.push({
      absoluteSrc: resolve(
        "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
      ),
      relativeDest: "ort-wasm-simd-threaded.wasm",
    });
    assets.push({
      absoluteSrc: resolve(
        "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
      ),
      relativeDest: "ort-wasm-simd-threaded.mjs",
    });
    assets.push({
      absoluteSrc: resolve("assets/rvm_mobilenetv3_fp32.onnx"),
      relativeDest: "rvm_mobilenetv3_fp32.onnx",
    });
  });
});

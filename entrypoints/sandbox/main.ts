import { env, Tensor, InferenceSession } from "onnxruntime-web";

const W = 256,
  H = 144;

let session: InferenceSession | null = null;
let r1i: Tensor, r2i: Tensor, r3i: Tensor, r4i: Tensor;
let input = new Float32Array(3 * W * H);
let proc: OffscreenCanvasRenderingContext2D;
let out: OffscreenCanvasRenderingContext2D;
let imgData: ImageData;
let u32: Uint32Array;

let pendingRequest: {
  bitmap: ImageBitmap;
  source: { window: WindowProxy };
} | null;

async function init(modelUrl: string, wasmPaths: object) {
  Object.assign(env.wasm, {
    wasmPaths,
    numThreads: 1,
    simd: true,
    proxy: false,
  });

  const preferredBackend = (await isWebGPUAvailable()) ? "webgpu" : "wasm";
  console.log(`[RVM sandbox] Using backend: ${preferredBackend}`);

  session = await InferenceSession.create(modelUrl, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
    enableCpuMemArena: true,
    enableMemPattern: true,
  });

  r1i = zero([1, 16, 1, 1]);
  r2i = zero([1, 20, 1, 1]);
  r3i = zero([1, 40, 1, 1]);
  r4i = zero([1, 64, 1, 1]);

  const pc = new OffscreenCanvas(W, H);
  proc = pc.getContext("2d", { willReadFrequently: true })!;

  const oc = new OffscreenCanvas(W, H);
  out = oc.getContext("2d", { alpha: true })!;
  imgData = out.createImageData(W, H);
  u32 = new Uint32Array(imgData.data.buffer);

  console.log("[RVM sandbox] Ready.");

  if (pendingRequest) {
    const { bitmap, source } = pendingRequest;
    pendingRequest = null;
    await processFrame(bitmap, source);
  }
}

async function processFrame(
  bitmap: ImageBitmap,
  source: { window: WindowProxy },
) {
  proc.drawImage(bitmap, 0, 0, W, H);
  bitmap.close();

  const px = proc.getImageData(0, 0, W, H).data;
  const n = W * H;
  for (let i = 0; i < n; i++) {
    input[i] = px[i * 4] / 255;
    input[n + i] = px[i * 4 + 1] / 255;
    input[n * 2 + i] = px[i * 4 + 2] / 255;
  }

  const res = await session!.run({
    src: new Tensor("float32", input, [1, 3, H, W]),
    r1i,
    r2i,
    r3i,
    r4i,
    downsample_ratio: new Tensor("float32", [0.4], [1]),
  });

  r1i = res.r1o;
  r2i = res.r2o;
  r3i = res.r3o;
  r4i = res.r4o;

  const pha = res.pha.data as Float32Array;
  for (let i = 0; i < n; i++) {
    const a = Math.round((1 - pha[i]) * 255);
    u32[i] = (a << 24) | 0x000000;
  }

  out.putImageData(imgData, 0, 0);
  const mask = (out.canvas as OffscreenCanvas).transferToImageBitmap();
  source.window.postMessage(
    { type: "BITMAP_MASK_RESPONSE", maskBitmap: mask, width: W, height: H },
    "*",
    [mask],
  );
}

async function isWebGPUAvailable(): Promise<boolean> {
  try {
    if (!("gpu" in navigator)) return false;
    const adapter = await (navigator as any).gpu.requestAdapter();
    return adapter !== null;
  } catch {
    return false;
  }
}

function zero(shape: number[]) {
  return new Tensor(
    "float32",
    new Float32Array(shape.reduce((a, b) => a * b, 1)),
    shape,
  );
}

window.addEventListener("message", async (event) => {
  console.log(event.data);
  const { type, pathAndModel, bitmap } = event.data;
  const source = event.source as { window: WindowProxy };

  if (type === "INIT_WASM_PATH") {
    const { model, ...paths } = pathAndModel;
    await init(model, paths);
    console.log("[RVM sandbox] WASM path initialized");
    return;
  }

  if (type === "REQUEST_BITMAP_MASK") {
    if (session) await processFrame(bitmap, source);
    else {
      if (pendingRequest) pendingRequest.bitmap.close();
      pendingRequest = { bitmap, source };
    }
  }
});

import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision"

let segmenter: ImageSegmenter
let isInitializing = false
let isReady = false
let pendingRequest: {
  bitmap: ImageBitmap
  timestamp: number
  source: { window: WindowProxy }
} | null = null

// Reusable buffers to prevent Garbage Collection (GC) thrashing
let canvas: OffscreenCanvas | null = null
let ctx: OffscreenCanvasRenderingContext2D | null = null
let imageData: ImageData | null = null
let lastMaskData: Float32Array | null = null
let uint32View: Uint32Array | null = null

const smoothingFactor = 0.8
const NOISE_THRESHOLD = 0.5

async function setup() {
  if (isInitializing) return
  isInitializing = true

  try {
    console.log("Starting vision tasks resolver...")
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
    )

    console.log("Creating segmenter...")
    segmenter = await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite",
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false
    })
    console.log("Setup complete!")
    isReady = true

    if (pendingRequest) {
      const { bitmap, timestamp, source } = pendingRequest
      pendingRequest = null
      processFrame(bitmap, timestamp, source)
    }
  } catch (error) {
    console.error("Setup failed:", error)
    isInitializing = false
  }
}

function processFrame(
  bitmap: ImageBitmap,
  timestamp: number,
  source: { window: WindowProxy }
) {
  segmenter.segmentForVideo(bitmap, timestamp, (result) => {
    const mask = result.confidenceMasks![0]
    const { width, height } = mask
    const bgData = mask.getAsFloat32Array()

    // Initialize or Resize reusable buffers
    if (!canvas || canvas.width !== width || canvas.height !== height) {
      canvas = new OffscreenCanvas(width, height)
      ctx = canvas.getContext("2d", { alpha: true })!
      imageData = ctx.createImageData(width, height)
      // Uint32Array allows us to manipulate 4 bytes (RGBA) at once
      uint32View = new Uint32Array(imageData.data.buffer)
      lastMaskData = new Float32Array(bgData.length)
      lastMaskData.set(bgData)
    }

    // Processing Loop
    for (let i = 0; i < bgData.length; i++) {
      const smoothed =
        bgData[i] * smoothingFactor + lastMaskData![i] * (1 - smoothingFactor)
      lastMaskData![i] = smoothed

      const alpha = smoothed > NOISE_THRESHOLD ? 0 : 255
      uint32View![i] = (alpha << 24) | 0x000000
    }

    ctx!.putImageData(imageData!, 0, 0)
    const maskBitmap = canvas.transferToImageBitmap()

    source.window.postMessage(
      { type: "BITMAP_MASK_RESPONSE", maskBitmap, width, height },
      "*",
      [maskBitmap]
    )

    bitmap.close()
  })
}

window.addEventListener("message", async (event) => {
  const { type, bitmap, timestamp } = event.data
  if (type !== "REQUEST_BITMAP_MASK") return

  const source = event.source as { window: WindowProxy }

  if (!isReady) {
    if (pendingRequest) pendingRequest.bitmap.close()
    pendingRequest = { bitmap, timestamp, source }

    if (!isInitializing) setup()
    return
  }

  processFrame(bitmap, timestamp, source)
})

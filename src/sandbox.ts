import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision"

let segmenter: ImageSegmenter
let isInitializing = false
let lastMaskData: Float32Array | null = null;

const smoothingFactor = 0.4;

async function setup() {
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
  } catch (error) {
    console.error("Setup failed:", error)
  }
}

window.addEventListener("message", async function (event) {
  const source = event.source as {
    window: WindowProxy
  }

  if (!segmenter && !isInitializing) {
    isInitializing = true
    await setup()
    isInitializing = false
  }

  if (!segmenter) return

  const { bitmap, timestamp } = event.data

  segmenter.segmentForVideo(bitmap, timestamp, (result) => {
    const masks = result.confidenceMasks!
    const width = masks[0].width
    const height = masks[0].height
    
    const offscreen = new OffscreenCanvas(width, height)
    const ctx = offscreen.getContext("2d")!
    const imageData = ctx.createImageData(width, height)
    const data = imageData.data

    // Get the background mask (Index 0)
    const bgData = masks[0].getAsFloat32Array()

    if (!lastMaskData) {
      lastMaskData = new Float32Array(bgData.length);
      lastMaskData.set(bgData);
    }

    for (let i = 0; i < bgData.length; i++) {
      // Apply temporal smoothing (Exponential Moving Average)
      lastMaskData[i] = (bgData[i] * smoothingFactor) + (lastMaskData[i] * (1 - smoothingFactor));
      
      const k = 10; const x0 = 0.5
      const val = lastMaskData[i];
      const sigmoid = 1 / (1 + Math.exp(-k * (val - x0)));
      
      const j = i * 4;
      data[j+3] = (1.0 - sigmoid) * 255;
    }

    ctx.putImageData(imageData, 0, 0)
    
    const maskBitmap = offscreen.transferToImageBitmap()
    source.window.postMessage({ maskBitmap, width, height }, event.origin, [maskBitmap])
    
    bitmap.close()
  })
})

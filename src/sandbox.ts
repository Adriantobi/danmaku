import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision"

let segmenter: ImageSegmenter
let isInitializing = false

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
      outputConfidenceMasks: false,
      outputCategoryMask: true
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
    const mask = result.categoryMask.getAsUint8Array()
    source.window.postMessage(
      {
        mask,
        width: result.categoryMask.width,
        height: result.categoryMask.height
      },
      event.origin
    )
    bitmap.close() // Clean up memory
  })
})

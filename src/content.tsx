import * as body_segmentation from "@tensorflow-models/body-segmentation"
import * as tf from "@tensorflow/tfjs"
import cssText from "data-text:~style.css"
import type { PlasmoCSConfig } from "plasmo"
import { useEffect, useRef, useState } from "react"

import "@tensorflow/tfjs-backend-webgl"

import Marquee from "~features/marquee"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"]
}

/**
 * Generates a style element with adjusted CSS to work correctly within a Shadow DOM.
 *
 * Tailwind CSS relies on `rem` units, which are based on the root font size (typically defined on the <html>
 * or <body> element). However, in a Shadow DOM (as used by Plasmo), there is no native root element, so the
 * rem values would reference the actual page's root font size—often leading to sizing inconsistencies.
 *
 * To address this, we:
 * 1. Replace the `:root` selector with `:host(plasmo-csui)` to properly scope the styles within the Shadow DOM.
 * 2. Convert all `rem` units to pixel values using a fixed base font size, ensuring consistent styling
 *    regardless of the host page's font size.
 */
export const getStyle = (): HTMLStyleElement => {
  const baseFontSize = 16

  let updatedCssText = cssText.replaceAll(":root", ":host(plasmo-csui)")
  const remRegex = /([\d.]+)rem/g
  updatedCssText = updatedCssText.replace(remRegex, (match, remValue) => {
    const pixelsValue = parseFloat(remValue) * baseFontSize

    return `${pixelsValue}px`
  })

  const styleElement = document.createElement("style")

  styleElement.textContent = updatedCssText

  return styleElement
}

const PlasmoOverlay = () => {
  const [videoFrame, setVideoFrame] = useState<HTMLVideoElement | null>(null)
  const textContainerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const interval = setInterval(() => {
      const video = document.querySelector(
        ".video-stream.html5-main-video"
      ) as HTMLVideoElement

      if (video) {
        setVideoFrame(video)
        clearInterval(interval)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!videoFrame || !canvasRef.current) return

    let running = true

    async function setup() {
      await tf.setBackend("webgl")
      await tf.ready()

      const video = document.querySelector("video")
      const model = body_segmentation.SupportedModels.MediaPipeSelfieSegmentation
      const segmenter = await body_segmentation.createSegmenter(model, {
        runtime: "tfjs",
        modelType:"general"
      })

      const canvas = canvasRef.current!
      const ctx = canvas.getContext("2d")

      video.width = video.videoWidth
      video.height = video.videoHeight

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      async function render() {
        if (!running || !ctx || !video) return
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          requestAnimationFrame(render)
          return
        }

        if (
          canvas.width !== video.videoWidth ||
          canvas.height !== video.videoHeight
        ) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }

        try {
          const segmentation = await segmenter.segmentPeople(
            video,
          )

          if (segmentation && segmentation.length > 0) {
            const mask = await body_segmentation.toBinaryMask(
              segmentation,
              { r: 0, g: 0, b: 0, a: 0 },
              { r: 0, g: 0, b: 0, a: 255 },
              false,
              0.6
            )
            const w = canvas.width
            const h = canvas.height

            ctx.clearRect(0, 0, w, h)

            const maskBitmap = await createImageBitmap(mask)
            ctx.drawImage(maskBitmap, 0, 0, w, h)
            maskBitmap.close()

            if (textContainerRef.current) {
              const maskUrl = `url(${canvas.toDataURL()})`

              textContainerRef.current.style.webkitMaskImage = maskUrl
              textContainerRef.current.style.webkitMaskRepeat = "no-repeat"
              textContainerRef.current.style.webkitMaskSize = "100% 100%"
              textContainerRef.current.style.webkitMaskComposite =
                "destination-out"
            }
          }
        } catch (err) {
          console.error("Segmentation error during render:", err)
        }

        // 7. Loop
        requestAnimationFrame(render)
      }
      render()
    }

    setup()

    return () => {
      running = false
    }
  }, [videoFrame])

  if (!videoFrame) return null

  return (
    <div
      id="danmaku"
      className="plasmo-absolute plasmo-pointer-events-none plasmo-select-none plasmo-overflow-hidden plasmo-z-50"
      style={{
        position: "absolute",
        left: videoFrame.offsetLeft,
        top: 56, // Adjust based on YouTube's header if necessary
        width: videoFrame.clientWidth,
        height: videoFrame.clientHeight
      }}>
      <div
        ref={textContainerRef}
        className="plasmo-flex plasmo-flex-col plasmo-gap-4 plasmo-text-white">
        {Array.from({ length: 10 }).map((_, index) => (
          <Marquee key={index} />
        ))}
      </div>

      <canvas
        ref={canvasRef}
        className="plasmo-w-full plasmo-h-full plasmo-absolute plasmo-top-0 plasmo-left-0 plasmo-hidden"
      />
    </div>
  )
}

export default PlasmoOverlay

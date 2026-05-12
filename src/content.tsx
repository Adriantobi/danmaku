import cssText from "data-text:~style.css"
import type { PlasmoCSConfig } from "plasmo"
import { useEffect, useRef, useState } from "react"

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
  const iframeRef = useRef<HTMLIFrameElement>(null)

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

  const sendFrameToSandbox = () => {
    const video = document.querySelector("video")
    if (
      !video ||
      video.videoWidth === 0 ||
      video.videoHeight === 0 ||
      video.readyState < 2 ||
      !iframeRef.current
    )
      return

    const offscreen = new OffscreenCanvas(video.videoWidth, video.videoHeight)
    const ctx = offscreen.getContext("2d")

    try {
      ctx.drawImage(video, 0, 0)
      const bitmap = offscreen.transferToImageBitmap()

      iframeRef.current.contentWindow.postMessage(
        {
          bitmap,
          timestamp: performance.now()
        },
        "*",
        [bitmap]
      )
    } catch (e) {
      // If this still fails, YouTube's CSP is preventing even internal drawing.
      // Ensure you aren't in a 'MAIN' world if trying to access protected pixels.
    }
  }

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Destructure width and height from the sandbox message
      const { mask, width, height } = event.data
      if (!mask || !canvasRef.current || !width || !height) return

      const ctx = canvasRef.current.getContext("2d")

      // Create the temp canvas using the ACTUAL mask dimensions
      const tempCanvas = document.createElement("canvas")
      tempCanvas.width = width
      tempCanvas.height = height
      const tempCtx = tempCanvas.getContext("2d")
      const imageData = tempCtx.createImageData(width, height)

      for (let i = 0; i < mask.length; i++) {
        // In DeepLab V3, '15' is usually the 'Person' class.
        // If you want ONLY people, use mask[i] === 15.
        // Using > 0 includes cars, chairs, etc.
        const isPerson = mask[i] === 15

        imageData.data[i * 4 + 0] = 0
        imageData.data[i * 4 + 1] = 0
        imageData.data[i * 4 + 2] = 0
        // Alpha: 0 (transparent) where the person is, 255 (opaque) elsewhere
        imageData.data[i * 4 + 3] = isPerson ? 0 : 255
      }

      tempCtx.putImageData(imageData, 0, 0)

      // Match the display canvas to the video's CSS size
      canvasRef.current.width = videoFrame.clientWidth
      canvasRef.current.height = videoFrame.clientHeight

      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
      // Optional: Smoother edges
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"

      ctx.drawImage(
        tempCanvas,
        0,
        0,
        canvasRef.current.width,
        canvasRef.current.height
      )

      if (textContainerRef.current) {
        textContainerRef.current.style.webkitMaskImage = `url(${canvasRef.current.toDataURL("image/png")})`
      }
    }

    window.addEventListener("message", handleMessage)
    return () => window.removeEventListener("message", handleMessage)
  }, [videoFrame])

  useEffect(() => {
    if (!videoFrame || !iframeRef.current) return

    let frameId: number

    const loop = () => {
      const video = document.querySelector("video")

      if (!video.paused && !video.ended) sendFrameToSandbox()
      frameId = requestAnimationFrame(loop)
    }

    loop()
    return () => cancelAnimationFrame(frameId)
  }, [videoFrame])

  if (!videoFrame) return null

  return (
    <div
      id="danmaku"
      className="plasmo-absolute plasmo-pointer-events-none plasmo-select-none plasmo-overflow-hidden plasmo-z-50"
      style={{
        position: "absolute",
        left: videoFrame.offsetLeft,
        top: 56 ?? videoFrame.offsetTop,
        width: videoFrame.clientWidth,
        height: videoFrame.clientHeight
      }}>
      <div
        ref={textContainerRef}
        className="plasmo-flex plasmo-flex-col plasmo-gap-4 plasmo-text-white"
        style={{
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskSize: "100% 100%"
        }}>
        {Array.from({ length: 16 }).map((_, i) => (
          <Marquee key={i} />
        ))}
      </div>
      <canvas ref={canvasRef} className="plasmo-hidden" />
      <iframe
        src={chrome.runtime.getURL("sandbox.html")}
        ref={iframeRef}
        className="plasmo-hidden"
      />
    </div>
  )
}

export default PlasmoOverlay

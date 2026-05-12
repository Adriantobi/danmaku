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

  const isProcessing = useRef(false)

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
    const video = videoFrame
    if (
      isProcessing.current ||
      !video ||
      video.readyState < 2 ||
      !iframeRef.current
    )
      return

    // Optimization: Downscale before sending. 256px is usually enough for the segmenter.
    const procWidth = 256
    const procHeight = (video.videoHeight / video.videoWidth) * procWidth

    const offscreen = new OffscreenCanvas(procWidth, procHeight)
    const ctx = offscreen.getContext("2d")

    try {
      ctx.drawImage(video, 0, 0, procWidth, procHeight)
      const bitmap = offscreen.transferToImageBitmap()

      isProcessing.current = true
      iframeRef.current.contentWindow.postMessage(
        { bitmap, timestamp: performance.now() },
        "*",
        [bitmap]
      )
    } catch (e) {
      isProcessing.current = false
    }
  }

  useEffect(() => {
const handleMessage = (event: MessageEvent) => {
  const { maskBitmap, width, height } = event.data
  if (!maskBitmap || !canvasRef.current || !textContainerRef.current) return

  const canvas = canvasRef.current
  canvas.width = width
  canvas.height = height
  
  const ctx = canvas.getContext("2d")
  if (!ctx) return

  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(maskBitmap, 0, 0)

 ctx.globalCompositeOperation = "source-over"
  ctx.filter = "blur(1px)"
  ctx.drawImage(canvas, 0, 0)

const newUrl = canvas.toDataURL("image/png")
  
  if (textContainerRef.current) 
    textContainerRef.current.style.webkitMaskImage = `url(${newUrl})`

  maskBitmap.close()
  isProcessing.current = false
}

    window.addEventListener("message", handleMessage)
    return () => {
      window.removeEventListener("message", handleMessage)
    }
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
          WebkitMaskSize: "100% 100%",
          transition: "webkit-mask-image 0.1s ease-out"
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

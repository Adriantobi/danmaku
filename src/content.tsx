import cssText from "data-text:~style.css"
import type { PlasmoCSConfig, PlasmoGetInlineAnchor } from "plasmo"
import { useEffect, useRef, useState } from "react"

import { Danmaku } from "~features/danmaku"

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

export const getInlineAnchor: PlasmoGetInlineAnchor = async () => ({
  element: document.querySelector(".html5-video-container"),
  insertPosition: "afterbegin"
})

const PlasmoOverlay = () => {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(
    null
  )
  const [iframeElement, setIframeElement] = useState<HTMLIFrameElement | null>(null)
  const [isIFrameReady, setIsIFrameReady] = useState<boolean>(false)

  useEffect(() => {
    const interval = setInterval(() => {
      const video = document.querySelector("video")

      if (video) {
        setVideoElement(video)
        clearInterval(interval)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  return (
    <>
      {videoElement &&
        videoElement?.clientWidth > 0 &&
        videoElement?.clientHeight > 0 && 
        isIFrameReady &&
        (
          <Danmaku video={videoElement} iframe={iframeElement} />
        )}
      <iframe
        src={chrome.runtime.getURL("sandbox.html")}
        ref={setIframeElement}
        className="plasmo-hidden"
        onLoad={() => setIsIFrameReady(true)}
      />
    </>
  )
}

export default PlasmoOverlay

import cssText from "data-text:~style.css"
import type { PlasmoCSConfig } from "plasmo"
import { useEffect, useState } from "react"

import { CountButton } from "~features/count-button"
import Marquee from "~features/marquee"
import { RandomText } from "~features/random-text"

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

  useEffect(() => {
    const interval = setInterval(() => {
      const videoFrame = document.getElementsByClassName(
        "video-stream html5-main-video"
      )[0]

      if (videoFrame) {
        setVideoFrame(videoFrame as HTMLVideoElement)
        console.log(videoFrame)
        clearInterval(interval)
      }
    }, 1000)
  }, [])

  return (
    <>
      {videoFrame && (
        <div
          id="tuff"
          style={{
            width: videoFrame.clientWidth,
            height: videoFrame.clientHeight,
            position: "absolute",
            left: videoFrame.offsetLeft,
            top: 56
          }}
          className="plasmo-z-50 plasmo-flex plasmo-flex-col plasmo-gap-4 plasmo-text-white plasmo-select-none plasmo-pointer-events-none plasmo-overflow-hidden">
          {Array.from({ length: 10 }).map((_, index) => (
            <Marquee key={index} />
          ))}
        </div>
      )}
    </>
  )
}

export default PlasmoOverlay

import { useState } from "react"

export function RandomText() {
  const [text, setText] = useState<string>(random_string())

  function random_string(minLength = 8, maxLength = 16) {
    const charset =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_-+=<>?"
    const length =
      Math.floor(Math.random() * (maxLength - minLength + 1)) + minLength
    const array = new Uint8Array(length)
    window.crypto.getRandomValues(array)
    return Array.from(array)
      .map((byte) => charset[byte % charset.length])
      .join("")
  }

  return <div className="plasmo-flex plasmo-h-fit">{text}</div>
}

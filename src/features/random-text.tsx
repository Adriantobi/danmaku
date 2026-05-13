export function RandomText() {
  const randomString = (minLength = 8, maxLength = 16) => {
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

  return (
    <div className="plasmo-flex plasmo-h-fit plasmo-text-2xl plasmo-whitespace-nowrap plasmo-drop-shadow-[1px_1px_1px_rgba(0,0,0,0.8)]">
      {randomString()}
    </div>
  )
}

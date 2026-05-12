import { RandomText } from "./random-text"

export default function Marquee() {
  return (
    <div
      className="plasmo-flex plasmo-gap-2 plasmo-flex-row plasmo-w-max plasmo-h-fit plasmo-flex-nowrap plasmo-left-full plasmo-animate-marquee"
      style={{}}>
      {Array.from({ length: 10 }).map((_, index) => (
        <RandomText key={index} />
      ))}
    </div>
  )
}

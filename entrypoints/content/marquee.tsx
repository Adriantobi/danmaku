import { RandomText } from "./random-text";

type MarqueeProps = {
  scroll: boolean;
};

export default function Marquee({ scroll }: MarqueeProps) {
  return (
    <div
      className="flex gap-2 flex-row w-max h-fit flex-nowrap left-full animate-marquee"
      style={{
        animationPlayState: scroll ? "running" : "paused",
      }}
    >
      {Array.from({ length: 10 }).map((_, index) => (
        <RandomText key={index} />
      ))}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";

import Marquee from "./marquee";

type DanmakuProps = {
  video: HTMLVideoElement;
  iframe: HTMLIFrameElement;
};

export function Danmaku({ video, iframe }: DanmakuProps) {
  const [rect, setRect] = useState({ width: 0, height: 0, top: 0, left: 0 });
  const [canScroll, setCanScroll] = useState<boolean>(true);
  const textContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const processingCanvasRef = useRef<OffscreenCanvas | null>(null);
  const isProcessing = useRef<boolean>(false);

  useEffect(() => {
    const updateDimensions = () => {
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

      const videoRect = video.getBoundingClientRect();
      const videoRatio = video.videoWidth / video.videoHeight;
      const elementRatio = videoRect.width / videoRect.height;

      const actualWidth =
        elementRatio > videoRatio
          ? videoRect.height * videoRatio
          : videoRect.width;
      const actualHeight =
        elementRatio > videoRatio
          ? videoRect.height
          : videoRect.width / videoRatio;
      const actualTop = video.offsetTop;
      const actualLeft = video.offsetLeft;

      setRect({
        width: actualWidth,
        height: actualHeight,
        top: actualTop,
        left: actualLeft,
      });
    };

    // Update on resize or when video metadata loads
    const resizeObserver = new ResizeObserver(updateDimensions);
    resizeObserver.observe(video);
    video.addEventListener("loadedmetadata", updateDimensions);

    video.onpause = () => setCanScroll(false);
    video.onplay = () => setCanScroll(true);

    updateDimensions();

    return () => {
      resizeObserver.disconnect();
      video.removeEventListener("loadedmetadata", updateDimensions);
    };
  }, [video]);

  useEffect(() => {
    if (!video || !iframe) return;

    let frameId: number;

    const loop = () => {
      if (!video.paused && !video.ended) {
        sendFrameToSandbox();
      }
      frameId = requestAnimationFrame(loop);
    };

    loop();
    return () => cancelAnimationFrame(frameId);
  }, [video, rect]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const { type, maskBitmap, width: w, height: h } = event.data;

      if (type === "BITMAP_MASK_FAILED") isProcessing.current = false;

      if (type === "BITMAP_MASK_RESPONSE") {
        if (!maskBitmap || !canvasRef.current || !textContainerRef.current)
          return;

        const canvas = canvasRef.current;
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(maskBitmap, 0, 0);

        const newUrl = canvas.toDataURL("image/png");
        textContainerRef.current.style.webkitMaskImage = `url(${newUrl})`;

        maskBitmap.close();
        isProcessing.current = false;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const sendFrameToSandbox = () => {
    if (isProcessing.current || !video || video.readyState < 2 || !iframe)
      return;

    // downscale before sending
    const procWidth = 256;
    const procHeight = (video.videoHeight / video.videoWidth) * procWidth;

    if (!processingCanvasRef.current)
      processingCanvasRef.current = new OffscreenCanvas(procWidth, procHeight);

    const ctx = processingCanvasRef.current.getContext("2d");

    try {
      ctx!.drawImage(video, 0, 0, procWidth, procHeight);
      const bitmap = processingCanvasRef.current.transferToImageBitmap();

      isProcessing.current = true;
      iframe.contentWindow!.postMessage(
        { type: "REQUEST_BITMAP_MASK", bitmap },
        "*",
        [bitmap],
      );
    } catch (e) {
      isProcessing.current = false;
    }
  };

  return (
    <div
      id="danmaku"
      className="absolute pointer-events-none select-none overflow-hidden z-50"
      style={{
        width: rect.width,
        height: rect.height,
        left: rect.left,
        top: rect.top,
      }}
    >
      <div
        ref={textContainerRef}
        className="flex flex-col gap-4 text-white h-full"
        style={{
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskSize: "100% 100%",
          maskMode: "alpha",
          transition: "webkit-mask-image 0.1s ease-out",
        }}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <Marquee key={i} scroll={canScroll} />
        ))}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

import { useState } from "react";
import { Danmaku } from "./danmaku";

export default () => {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(
    null,
  );
  const [iframeElement, setIframeElement] = useState<HTMLIFrameElement | null>(
    null,
  );
  const [isIFrameReady, setIsIFrameReady] = useState<boolean>(false);

  useEffect(() => {
    const interval = setInterval(() => {
      const video = document.querySelector("video");

      if (video) {
        setVideoElement(video);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isIFrameReady && iframeElement?.contentWindow) {
      const wasmPath = {
        mjs: browser.runtime.getURL("/ort-wasm-simd-threaded.mjs"),
        wasm: browser.runtime.getURL("/ort-wasm-simd-threaded.wasm"),
        model: browser.runtime.getURL("/rvm_mobilenetv3_fp32.onnx"),
      };

      iframeElement.contentWindow.postMessage(
        {
          type: "INIT_WASM_PATH",
          pathAndModel: wasmPath,
        },
        "*",
      );
    }
  }, [isIFrameReady, iframeElement]);

  return (
    <>
      {videoElement &&
        videoElement?.clientWidth > 0 &&
        videoElement?.clientHeight > 0 &&
        isIFrameReady &&
        iframeElement && (
          <Danmaku video={videoElement} iframe={iframeElement} />
        )}
      <iframe
        src={browser.runtime.getURL("/sandbox.html")}
        ref={setIframeElement}
        className="plasmo-hidden"
        onLoad={() => setTimeout(() => setIsIFrameReady(true), 10000)}
      />
    </>
  );
};

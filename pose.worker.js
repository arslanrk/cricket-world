import { PoseLandmarker } from "@mediapipe/tasks-vision";
import loader from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url";
import wasm from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url";

let model;
self.onmessage = async ({ data }) => {
  try {
    if (!data.image) {
      model = await PoseLandmarker.createFromOptions(
        {
          wasmLoaderPath: new URL(loader, self.location.href).href,
          wasmBinaryPath: new URL(wasm, self.location.href).href,
        },
        {
          baseOptions: { modelAssetPath: data.url, delegate: "CPU" },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        },
      );
      postMessage({ ready: true });
      return;
    }
    const result = model.detectForVideo(data.image, data.time);
    postMessage({ landmarks: result.landmarks[0], time: data.time });
  } catch (error) {
    postMessage({ error: String(error) });
  } finally {
    data.image?.close();
  }
};

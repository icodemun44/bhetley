import type { InferenceSession, Tensor } from "onnxruntime-node";
import { ModerationFrameProvider, env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";

export interface FrameModerationResult {
  flagged: boolean;
  score: number;
}

export interface FrameClassifier {
  classify(imageBytes: Buffer): Promise<FrameModerationResult>;
}

const MOCK_FLAG_MARKER = Buffer.from("NEPCHAT_TEST_FLAG_FRAME");

class MockFrameClassifier implements FrameClassifier {
  async classify(imageBytes: Buffer): Promise<FrameModerationResult> {
    const flagged = imageBytes.includes(MOCK_FLAG_MARKER);
    return { flagged, score: flagged ? 1 : 0 };
  }
}

export function mockFlaggedFrameBytes(): Buffer {
  return Buffer.concat([Buffer.from("fake-jpeg-bytes-"), MOCK_FLAG_MARKER]);
}

const ONNX_INPUT_SIZE = 224;

class OnnxFrameClassifier implements FrameClassifier {
  private sessionPromise: Promise<InferenceSession> | null = null;

  constructor(private readonly modelPath: string) {}

  private async getSession(): Promise<InferenceSession> {
    if (!this.sessionPromise) {
      this.sessionPromise = (async () => {
        const ort = await import("onnxruntime-node");
        return ort.InferenceSession.create(this.modelPath);
      })();
    }
    return this.sessionPromise;
  }

  private async toInputTensor(imageBytes: Buffer): Promise<Tensor> {
    const ort = await import("onnxruntime-node");
    const sharp = (await import("sharp")).default;

    const { data } = await sharp(imageBytes)
      .resize(ONNX_INPUT_SIZE, ONNX_INPUT_SIZE, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const floatData = new Float32Array(3 * ONNX_INPUT_SIZE * ONNX_INPUT_SIZE);
    const pixelCount = ONNX_INPUT_SIZE * ONNX_INPUT_SIZE;
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      floatData[pixel] = (data[pixel * 3] ?? 0) / 255;
      floatData[pixelCount + pixel] = (data[pixel * 3 + 1] ?? 0) / 255;
      floatData[2 * pixelCount + pixel] = (data[pixel * 3 + 2] ?? 0) / 255;
    }

    return new ort.Tensor("float32", floatData, [1, 3, ONNX_INPUT_SIZE, ONNX_INPUT_SIZE]);
  }

  async classify(imageBytes: Buffer): Promise<FrameModerationResult> {
    const session = await this.getSession();
    const inputName = session.inputNames[0];
    if (!inputName) throw new Error("ONNX model has no input tensors");

    const tensor = await this.toInputTensor(imageBytes);
    const results = await session.run({ [inputName]: tensor });

    const outputName = session.outputNames[0];
    if (!outputName) throw new Error("ONNX model has no output tensors");
    const output = results[outputName];
    if (!output) throw new Error("ONNX model produced no output for the expected tensor");

    const scores = output.data as Float32Array;
    const score = scores.length === 1 ? (scores[0] ?? 0) : Math.max(...Array.from(scores));

    return { flagged: score >= env.MODERATION_FRAME_FLAG_THRESHOLD, score };
  }
}

let cachedClassifier: FrameClassifier | null = null;

export function getFrameClassifier(): FrameClassifier {
  if (cachedClassifier) return cachedClassifier;

  if (env.MODERATION_FRAME_PROVIDER === ModerationFrameProvider.Onnx && env.NSFW_MODEL_PATH) {
    logger.info({ modelPath: env.NSFW_MODEL_PATH }, "moderation: using onnx frame classifier");
    cachedClassifier = new OnnxFrameClassifier(env.NSFW_MODEL_PATH);
  } else {
    cachedClassifier = new MockFrameClassifier();
  }

  return cachedClassifier;
}

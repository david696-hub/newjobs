import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import fs from "fs/promises";
import path from "path";

if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath);
}

const probeDurationSeconds = (inputPath) =>
  new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, data) => {
      if (err) return reject(err);
      const seconds = Number(data?.format?.duration);
      resolve(Number.isFinite(seconds) ? seconds : null);
    });
  });

const runFfmpeg = (inputPath, outputPath, outputOptions) =>
  new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions(outputOptions)
      .on("end", resolve)
      .on("error", reject)
      .save(outputPath);
  });

export const trimVideoToMaxSeconds = async (inputPath, maxSeconds) => {
  if (!ffmpegPath) {
    throw new Error("ffmpeg-static not available");
  }

  const duration = await probeDurationSeconds(inputPath).catch(() => null);
  if (duration !== null && duration <= maxSeconds) return inputPath;

  const ext = path.extname(inputPath);
  const trimmedPath = inputPath.replace(ext, `-trimmed${ext}`);

  // Try a fast stream copy first. If it fails, fall back to re-encode.
  try {
    await runFfmpeg(inputPath, trimmedPath, ["-t", String(maxSeconds), "-c", "copy"]);
  } catch {
    await runFfmpeg(inputPath, trimmedPath, [
      "-t",
      String(maxSeconds),
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
    ]);
  }

  await fs.rename(trimmedPath, inputPath);
  return inputPath;
};

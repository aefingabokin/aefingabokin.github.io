// GIF -> H.264 MP4 (+ JPEG plakat). Notkun: swift tomp4.swift <in.gif> <out.mp4> <pingpong 0|1> <poster.jpg>
import AVFoundation
import ImageIO
import UniformTypeIdentifiers
let a = CommandLine.arguments, src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!
let outURL = URL(fileURLWithPath: a[2]); try? FileManager.default.removeItem(at: outURL)
var frames = (0..<CGImageSourceGetCount(src)).map { CGImageSourceCreateImageAtIndex(src, $0, nil)! }
if a[3] == "1" { frames += frames.dropFirst().dropLast().reversed() }
let w = frames[0].width, h = frames[0].height
let wr = try! AVAssetWriter(outputURL: outURL, fileType: .mp4)
let inp = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 450_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264MainAutoLevel, AVVideoMaxKeyFrameIntervalKey: 30]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: inp, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
wr.add(inp); wr.startWriting(); wr.startSession(atSourceTime: .zero)
for (i, f) in frames.enumerated() {
  while !inp.isReadyForMoreMediaData { usleep(1000) }
  var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); let b = pb!
  CVPixelBufferLockBaseAddress(b, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(b), width: w, height: h, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.draw(f, in: CGRect(x: 0, y: 0, width: w, height: h)); CVPixelBufferUnlockBaseAddress(b, [])
  ad.append(b, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: 10))
}
inp.markAsFinished(); let sem = DispatchSemaphore(value: 0)
wr.endSession(atSourceTime: CMTime(value: CMTimeValue(frames.count), timescale: 10)); wr.finishWriting { sem.signal() }; sem.wait()
print("mp4", wr.status.rawValue, frames.count)
let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[4]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(d, frames[0], [kCGImageDestinationLossyCompressionQuality: 0.72] as CFDictionary); CGImageDestinationFinalize(d)

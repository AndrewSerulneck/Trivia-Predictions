// Encodes the TV intro stinger: PNG frames + boom (0.00 s) + shine (2.15 s) -> one H.264/AAC MP4.
// docs/tv-app-smoothness-plan.md Phase 3. No ffmpeg needed (AVFoundation).
// Usage: swift scripts/encode-stinger-video.swift <frames-dir> <out.mp4> [fps=60] [video-kbps=3600]
import AVFoundation
import CoreGraphics
import ImageIO

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: encode-stinger-video.swift <frames-dir> <out.mp4> [fps] [video-kbps]"); exit(1) }
let framesDir = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
let fps = args.count > 3 ? Int32(args[3])! : 60
let videoKbps = args.count > 4 ? Int(args[4])! : 3600
let repo = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let boomURL = repo.appendingPathComponent("public/brand/web/htc-stinger-boom-v1.m4a")
let shineURL = repo.appendingPathComponent("public/brand/web/htc-stinger-shine-v1.m4a")
let shineStart = 2.15 // T_TAG: "IT'S GAME TIME." never before this (standing rule)
let sampleRate = 48000.0

let frames = try FileManager.default.contentsOfDirectory(atPath: framesDir.path).filter { $0.hasSuffix(".png") }.sorted()
guard !frames.isEmpty else { print("no frames"); exit(1) }
let duration = Double(frames.count) / Double(fps)
try? FileManager.default.removeItem(at: outURL)

// ---- Audio: decode both clips to 48 kHz mono float, sum into one buffer of the video's length.
func decode(_ url: URL) throws -> [Float] {
  let asset = AVURLAsset(url: url)
  let track = asset.tracks(withMediaType: .audio)[0]
  let reader = try AVAssetReader(asset: asset)
  let out = AVAssetReaderTrackOutput(track: track, outputSettings: [
    AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: sampleRate, AVNumberOfChannelsKey: 1,
    AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false,
  ])
  reader.add(out)
  reader.startReading()
  var samples = [Float]()
  while let buf = out.copyNextSampleBuffer(), let block = CMSampleBufferGetDataBuffer(buf) {
    let n = CMBlockBufferGetDataLength(block)
    var chunk = [Float](repeating: 0, count: n / 4)
    chunk.withUnsafeMutableBytes { _ = CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: n, destination: $0.baseAddress!) }
    samples += chunk
  }
  return samples
}
let total = Int(duration * sampleRate)
var mix = [Float](repeating: 0, count: total)
for (clip, start) in [(try decode(boomURL), 0.0), (try decode(shineURL), shineStart)] {
  let off = Int(start * sampleRate)
  for (i, s) in clip.enumerated() where off + i < total { mix[off + i] += s }
}
var peak: Float = 0
for s in mix { peak = max(peak, abs(s)) }
if peak > 0.98 { let k = 0.98 / peak; for i in 0..<mix.count { mix[i] *= k }; print("audio peak \(peak) scaled") }

// ---- Writer.
let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true // moov atom first: starts playing before it has fully downloaded
let first = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(framesDir.appendingPathComponent(frames[0]) as CFURL, nil)!, 0, nil)!
let W = first.width, H = first.height
let videoIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
    AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: videoKbps * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    AVVideoMaxKeyFrameIntervalKey: Int(fps), AVVideoExpectedSourceFrameRateKey: Int(fps), AVVideoAllowFrameReorderingKey: false,
  ],
])
videoIn.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: videoIn, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H,
])
let audioIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [
  AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: sampleRate, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 96000,
])
audioIn.expectsMediaDataInRealTime = false
writer.add(videoIn)
writer.add(audioIn)
guard writer.startWriting() else { print("start failed: \(String(describing: writer.error))"); exit(1) }
writer.startSession(atSourceTime: .zero)

func pixelBuffer(_ index: Int) -> CVPixelBuffer {
  let img = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(framesDir.appendingPathComponent(frames[index]) as CFURL, nil)!, 0, nil)!
  var pb: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
  CVPixelBufferLockBaseAddress(pb!, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pb!), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb!),
    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
  CVPixelBufferUnlockBaseAddress(pb!, [])
  return pb!
}

let group = DispatchGroup()
var next = 0
group.enter()
videoIn.requestMediaDataWhenReady(on: DispatchQueue(label: "video")) {
  while videoIn.isReadyForMoreMediaData && next < frames.count {
    adaptor.append(pixelBuffer(next), withPresentationTime: CMTime(value: CMTimeValue(next), timescale: fps))
    next += 1
  }
  if next >= frames.count { videoIn.markAsFinished(); group.leave() }
}
var sent = 0
let chunk = 1024
group.enter()
audioIn.requestMediaDataWhenReady(on: DispatchQueue(label: "audio")) {
  while audioIn.isReadyForMoreMediaData && sent < total {
    let n = min(chunk, total - sent)
    var asbd = AudioStreamBasicDescription(mSampleRate: sampleRate, mFormatID: kAudioFormatLinearPCM,
      mFormatFlags: kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked, mBytesPerPacket: 4, mFramesPerPacket: 1, mBytesPerFrame: 4,
      mChannelsPerFrame: 1, mBitsPerChannel: 32, mReserved: 0)
    var fmt: CMAudioFormatDescription?
    CMAudioFormatDescriptionCreate(allocator: nil, asbd: &asbd, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &fmt)
    var block: CMBlockBuffer?
    CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: n * 4, blockAllocator: nil, customBlockSource: nil,
      offsetToData: 0, dataLength: n * 4, flags: 0, blockBufferOut: &block)
    mix.withUnsafeBytes { _ = CMBlockBufferReplaceDataBytes(with: $0.baseAddress! + sent * 4, blockBuffer: block!, offsetIntoDestination: 0, dataLength: n * 4) }
    var sample: CMSampleBuffer?
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: block!, formatDescription: fmt!, sampleCount: n,
      presentationTimeStamp: CMTime(value: CMTimeValue(sent), timescale: Int32(sampleRate)), packetDescriptions: nil, sampleBufferOut: &sample)
    audioIn.append(sample!)
    sent += n
  }
  if sent >= total { audioIn.markAsFinished(); group.leave() }
}
group.notify(queue: .main) {
  writer.finishWriting {
    if writer.status == .completed { print("wrote \(outURL.path) (\(frames.count) frames, \(duration) s)"); exit(0) }
    print("failed: \(String(describing: writer.error))"); exit(1)
  }
}
dispatchMain()

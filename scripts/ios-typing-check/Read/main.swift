import Foundation
import Vision

/// Prints the words in each picture as a person would read them: { "<file>": [{ text, top, bottom }] }, with 0 at the top
/// of the picture and 1 at the bottom. No language correction, so a word that isn't there is never guessed.
var read: [String: [[String: Any]]] = [:]
for path in CommandLine.arguments.dropFirst() {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.usesLanguageCorrection = false
  request.recognitionLanguages = ["en-US"]
  try VNImageRequestHandler(url: URL(fileURLWithPath: path)).perform([request])
  read[path] = (request.results ?? []).compactMap { line in
    guard let text = line.topCandidates(1).first?.string else { return nil }
    return ["text": text, "top": 1 - line.boundingBox.maxY, "bottom": 1 - line.boundingBox.minY]
  }
}
print(String(data: try JSONSerialization.data(withJSONObject: read), encoding: .utf8)!)

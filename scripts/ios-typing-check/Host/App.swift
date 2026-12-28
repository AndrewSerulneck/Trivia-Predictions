import SwiftUI
import WebKit
struct Web: UIViewRepresentable {
  func makeUIView(context: Context) -> WKWebView {
    let c = WKWebViewConfiguration()
    let w = WKWebView(frame: .zero, configuration: c)
    w.scrollView.contentInsetAdjustmentBehavior = .never
    w.isOpaque = false
    let u = ProcessInfo.processInfo.environment["PAGE"] ?? "http://localhost:4310/"
    w.load(URLRequest(url: URL(string: u)!))
    return w
  }
  func updateUIView(_ v: WKWebView, context: Context) {}
}
@main struct HostApp: App { var body: some Scene { WindowGroup { Web().ignoresSafeArea(.keyboard).ignoresSafeArea(edges: .bottom).background(Color.black) } } }

import SwiftUI
import WebKit

/// A web view set up like the player app's (native/capacitor.config.json: no content inset, below the status bar).
struct Web: UIViewRepresentable {
  let page: String
  func makeUIView(context: Context) -> WKWebView {
    let web = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.isOpaque = false
    if let url = URL(string: page) { web.load(URLRequest(url: url)) }
    return web
  }
  func updateUIView(_ web: WKWebView, context: Context) {}
}

@main struct HostApp: App {
  private let page = ProcessInfo.processInfo.environment["PAGE"] ?? ""
  var body: some Scene {
    WindowGroup { Web(page: page).ignoresSafeArea(.keyboard).ignoresSafeArea(edges: .bottom).background(Color.black) }
  }
}

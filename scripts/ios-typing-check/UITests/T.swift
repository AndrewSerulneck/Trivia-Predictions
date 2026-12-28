import XCTest
final class T: XCTestCase {
  func snap(_ n: String) { let a = XCUIScreen.main.screenshot().pngRepresentation; let d = ProcessInfo.processInfo.environment["OUT"]!; try? a.write(to: URL(fileURLWithPath: d + "/" + n + ".png")) }
  func drive(_ app: XCUIApplication, _ n: String) {
    let f = app.webViews.textFields.firstMatch
    XCTAssertTrue(f.waitForExistence(timeout: 40)); sleep(1)
    f.tap(); sleep(1)
    let c = app.buttons["Continue"]; if c.exists { c.tap(); usleep(500_000) }
    app.typeText("singing"); usleep(700_000); snap(n)
  }
  func testApp() {
    let e = ProcessInfo.processInfo.environment
    for s in e["STATES"]!.split(separator: ",") {
      let app = XCUIApplication(); app.launchEnvironment["PAGE"] = "http://localhost:4310/crowd-sourced?moments&state=" + s; app.launch()
      drive(app, "app-" + s.replacingOccurrences(of: "&", with: "_")); app.terminate()
    }
  }
  func testSafari() {
    let e = ProcessInfo.processInfo.environment
    for s in e["STATES"]!.split(separator: ",") {
      let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.launch()
      app.open(URL(string: "http://localhost:4310/crowd-sourced?moments&state=" + s)!)
      drive(app, "safari-" + s.replacingOccurrences(of: "&", with: "_")); app.terminate()
    }
  }
  func testSnatch() {
    let app = XCUIApplication(); app.launchEnvironment["PAGE"] = "http://localhost:4310/snatchphrase?demo=1"; app.launch(); sleep(6); snap("snatch-before")
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2)
    let c = app.buttons["Continue"]; if c.exists { c.tap(); sleep(1) }
    snap("snatch-open")
  }
}

import XCTest

/// Opens each screen on a simulated iPhone, taps its box, types, and saves a picture. Run by
/// scripts/lib/iphoneTyping.cjs, which reads the pictures. Nothing is judged here: an iPhone says a box is on screen
/// when it hasn't painted it.
final class T: XCTestCase {
  private let env = ProcessInfo.processInfo.environment

  private func states(_ name: String) -> [String] { (env[name] ?? "").split(separator: ",").map(String.init) }
  private func page(_ state: String) -> String { env["PAGE"]! + state }

  private func type(in app: XCUIApplication, as name: String) {
    let box = app.webViews.textFields.firstMatch
    // A game may have a button to tap first ("Join"), or open without it.
    if let first = env["TAP_FIRST"], !first.isEmpty {
      let button = app.webViews.buttons[first].firstMatch
      for _ in 0..<100 where !box.exists && !button.exists { usleep(400_000) }
      if !box.exists { usleep(400_000); button.tap() }
    }
    guard box.waitForExistence(timeout: 40) else { return save("\(name)-nothing-to-tap", app) }
    // "next": the box of the question after this one, 24 seconds on.
    if name.contains("-next-") { sleep(24) }
    usleep(700_000)
    // "untapped": the page opens the keyboard. Where it doesn't, nothing is typed, and the picture says so.
    let isUntapped = name.hasSuffix("-untapped")
    if !isUntapped { box.tap() }
    _ = app.keyboards.firstMatch.waitForExistence(timeout: 5)
    if isUntapped && !app.keyboards.firstMatch.exists { return save(name, app) }
    // The first keyboard on a new simulator opens under a tip.
    let tip = app.buttons["Continue"]
    if tip.exists { tip.tap(); usleep(400_000) }
    app.typeText(env["WORD"]!)
    if name.hasSuffix("-leave") { return leave(app, as: name) }
    if name.hasSuffix("-again") {
      // Sent. A teammate goes on typing in the same box. For the player who is up it goes, and comes back a turn later.
      app.typeText("\n")
      if !name.contains("teammate") {
        _ = box.waitForNonExistence(timeout: 5)
        guard box.waitForExistence(timeout: 10) else { return save("\(name)-nothing-to-tap", app) }
        usleep(700_000)
        box.tap()
        _ = app.keyboards.firstMatch.waitForExistence(timeout: 5)
      }
      usleep(500_000)
      app.typeText(env["WORD"]!)
    }
    usleep(700_000)
    save(name, app)
    drag(app)
    save("\(name)-dragged", app)
  }

  /// Goes to the Home Screen for 20 seconds, which freezes the page, and comes back. "answered" sends the word first.
  private func leave(_ app: XCUIApplication, as name: String) {
    if name.contains("-answered-") {
      app.webViews.buttons["Submit"].firstMatch.tap()
      usleep(1_500_000)
    }
    XCUIDevice.shared.press(.home)
    sleep(20)
    app.activate()
    _ = app.webViews.firstMatch.waitForExistence(timeout: 10)
    usleep(3_000_000)
    save(name, app)
  }

  /// A finger down the page and back up it, between the box and the keyboard.
  private func drag(_ app: XCUIApplication) {
    let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42))
    for dy in [0.2, 0.52] {
      from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: dy)))
      usleep(500_000)
    }
  }

  /// The picture, and where the bar on top of the keyboard begins (0 is the top of the screen, 1 the bottom). 0 when either
  /// is missing: the keyboard's own guesses at the word sit between the two, and must never be read as the box.
  private func save(_ name: String, _ app: XCUIApplication) {
    let picture = XCUIScreen.main.screenshot()
    let bar = app.toolbars.firstMatch
    let up = app.keyboards.firstMatch.exists && bar.exists && bar.frame.maxY <= app.keyboards.firstMatch.frame.minY + 1
    let out = URL(fileURLWithPath: env["OUT"]!)
    try? picture.pngRepresentation.write(to: out.appendingPathComponent("\(name).png"))
    let facts = ["keyboard": up ? Double(bar.frame.minY / picture.image.size.height) : 0]
    try? JSONSerialization.data(withJSONObject: facts).write(to: out.appendingPathComponent("\(name).json"))
  }

  func testTyping() {
    for state in states("APP_STATES") {
      // Started again for each screen (this also ends the last one). Loading the next page in the same app is quicker, but
      // its keyboard is still up then, the page never scrolls, and a hidden box shows.
      let app = XCUIApplication()
      app.launchEnvironment["PAGE"] = page(state)
      app.launch()
      type(in: app, as: "app-\(state)")
    }
    for state in states("SAFARI_STATES") {
      let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
      app.launch()
      app.open(URL(string: page(state))!)
      type(in: app, as: "safari-\(state)")
      app.terminate()
    }
  }
}

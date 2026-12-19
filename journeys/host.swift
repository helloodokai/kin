// A journey's window: kin's real page in WebKit (the engine Kin.app uses), with no window on the person's screen.
// The page's vow.* calls and kin's news go through the journey runner on stdin and stdout, one JSON object a line:
//   out: {"call": n, "name": door, "args": "{...}"}           a door the page called
//        {"done": n, "ok": bool, "value": "..."}               the answer to an "eval" or a "shot"
//        {"log": "..."}                                        what the page wrote to its console
//   in:  {"reply": n, "ok": bool, "text": "..."}               a door's answer
//        {"push": "..."}                                       kin's news, as vow.on hears it
//        {"eval": n, "js": "..."}                              run in the page (await allowed); its value back as text
//        {"shot": n, "path": "x.png"}                          the page as it looks now
// Usage: host UI_DIR BRIDGE_JS [WIDTH HEIGHT]
import AppKit
import WebKit

func say(_ o: [String: Any]) {
    let d = try! JSONSerialization.data(withJSONObject: o)
    FileHandle.standardOutput.write(d + Data([10]))
}

final class Host: NSObject, WKScriptMessageHandlerWithReply, WKScriptMessageHandler, WKNavigationDelegate {
    let view: WKWebView
    let window: NSWindow
    var next = 0
    var waiting: [Int: (Any?, String?) -> Void] = [:]

    init(ui: URL, bridge: String, size: NSSize) {
        let config = WKWebViewConfiguration()
        let content = config.userContentController
        let console = "for (const k of ['log','warn','error']) { const f = console[k]; console[k] = (...a) => { "
            + "try { window.webkit.messageHandlers.log.postMessage(k + ': ' + a.map(String).join(' ')); } catch (_) {} f.apply(console, a); }; }"
            + "window.addEventListener('error', e => window.webkit.messageHandlers.log.postMessage('error: ' + e.message + ' at ' + e.filename + ':' + e.lineno));"
        content.addUserScript(WKUserScript(source: console, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        view = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: config)
        // a real window, so the page animates as in the app, but never in front of the person: below every
        // other window, out of the way and nearly clear
        window = NSWindow(contentRect: NSRect(origin: NSPoint(x: 0, y: 0), size: size), styleMask: [.borderless],
                          backing: .buffered, defer: false)
        super.init()
        content.addScriptMessageHandler(self, contentWorld: .page, name: "vow")
        content.add(self, name: "log")
        window.contentView = view
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)))
        window.alphaValue = 0.02
        window.ignoresMouseEvents = true
        window.orderBack(nil)
        // the page stays awake when the window is covered or the screen sleeps (overnight runs), so its fades run
        // as in the app rather than freezing half way
        let awake = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
        if view.responds(to: awake) {
            typealias Set = @convention(c) (AnyObject, Selector, Bool) -> Void
            unsafeBitCast(view.method(for: awake), to: Set.self)(view, awake, false)
        }
        view.navigationDelegate = self
        view.loadFileURL(ui.appendingPathComponent("index.html"), allowingReadAccessTo: ui)
    }

    // a door the page called: the runner answers it
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard let b = m.body as? [String: Any], let name = b["name"] as? String else { replyHandler(nil, "no door named"); return }
        next += 1
        waiting[next] = replyHandler
        say(["call": next, "name": name, "args": b["args"] as? String ?? "{}"])
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        say(["log": "\(m.body)"])
    }

    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { say(["log": "error: \(e)"]) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { say(["log": "error: \(e)"]) }

    func take(_ line: String) {
        guard let d = line.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return }
        if let n = o["reply"] as? Int, let r = waiting.removeValue(forKey: n) {
            if o["ok"] as? Bool ?? false { r(o["text"] as? String ?? "", nil) } else { r(nil, o["text"] as? String ?? "failed") }
        } else if let t = o["push"] as? String {
            view.evaluateJavaScript("window.__vowPush(\(String(data: try! JSONSerialization.data(withJSONObject: [t]), encoding: .utf8)!)[0])")
        } else if let n = o["eval"] as? Int, let js = o["js"] as? String {
            view.callAsyncJavaScript("const v = await (async () => { \(js) })(); return v === undefined ? '' : (typeof v === 'string' ? v : JSON.stringify(v));",
                                     arguments: [:], in: nil, in: .page) { r in
                switch r {
                case .success(let v): say(["done": n, "ok": true, "value": "\(v)"])
                case .failure(let e): say(["done": n, "ok": false, "value": "\(e)"])
                }
            }
        } else if let n = o["shot"] as? Int, let path = o["path"] as? String {
            view.takeSnapshot(with: nil) { img, err in
                guard let img = img, let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                      let png = rep.representation(using: .png, properties: [:]) else {
                    say(["done": n, "ok": false, "value": "\(String(describing: err))"]); return
                }
                do { try png.write(to: URL(fileURLWithPath: path)); say(["done": n, "ok": true, "value": path]) }
                catch { say(["done": n, "ok": false, "value": "\(error)"]) }
            }
        }
    }
}

let a = CommandLine.arguments
guard a.count >= 3, let bridge = try? String(contentsOfFile: a[2], encoding: .utf8) else {
    FileHandle.standardError.write("usage: host UI_DIR BRIDGE_JS [WIDTH HEIGHT]\n".data(using: .utf8)!); exit(2)
}
let size = a.count >= 5 ? NSSize(width: Double(a[3]) ?? 1280, height: Double(a[4]) ?? 800) : NSSize(width: 1280, height: 800)
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)          // no Dock icon, never takes focus
let host = Host(ui: URL(fileURLWithPath: a[1], isDirectory: true), bridge: bridge, size: size)
Thread.detachNewThread {
    while let line = readLine() { DispatchQueue.main.async { host.take(line) } }
    DispatchQueue.main.async { exit(0) }
}
app.run()

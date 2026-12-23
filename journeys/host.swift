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

// The page is served as Vow serves an app's (runtime/vow_app_mac.m, vow_app_sealed.h), policy and all, so what would be
// refused in Kin.app is refused here
let policy = "default-src vow:; script-src vow: 'unsafe-inline'; style-src vow: 'unsafe-inline'; img-src vow: data: blob:; "
    + "media-src vow: blob: mediastream:; font-src vow: data:; connect-src vow: https://api.openai.com/v1/realtime wss://api.openai.com/v1/realtime; "
    + "worker-src vow: blob:; frame-src vow://app/_vow/sealed; object-src 'none'"
let sealedPolicy = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; "
    + "img-src data: blob:; media-src data: blob:; font-src data: blob:; connect-src data: blob:; worker-src blob:; "
    + "frame-src 'none'; child-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
let sealedPage = "<!doctype html><script>addEventListener('message', function once(e) {"
    + "if (e.source !== parent || typeof e.data !== 'string') return; removeEventListener('message', once);"
    + "document.open(); document.write(e.data); document.close(); });</script>"

final class Files: NSObject, WKURLSchemeHandler {
    let ui: URL
    init(_ ui: URL) { self.ui = ui }
    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        if task.request.url!.path == "/_vow/camera/frame" { return red(task) }
        let path = task.request.url!.path, sealed = path == "/_vow/sealed"
        let file = ui.appendingPathComponent(path == "/" || path.isEmpty ? "index.html" : path).standardizedFileURL
        let types = ["html": "text/html", "css": "text/css", "js": "text/javascript", "json": "application/json", "svg": "image/svg+xml",
                     "png": "image/png", "jpg": "image/jpeg", "woff2": "font/woff2"]
        let body = sealed ? Data(sealedPage.utf8) : file.path.hasPrefix(ui.standardizedFileURL.path + "/") ? try? Data(contentsOf: file) : nil
        task.didReceive(HTTPURLResponse(url: task.request.url!, statusCode: body == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": sealed ? "text/html" : types[file.pathExtension] ?? "application/octet-stream",
            "Content-Security-Policy": sealed ? sealedPolicy : policy, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"])!)
        if let body { task.didReceive(body) }
        task.didFinish()
    }
    // a camera that sees only red, never the room
    var frames = 0
    let still: Data = {
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 320, pixelsHigh: 240, bitsPerSample: 8, samplesPerPixel: 4,
                                   hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        NSColor(deviceRed: 0.8, green: 0.15, blue: 0.15, alpha: 1).setFill()
        NSRect(x: 0, y: 0, width: 320, height: 240).fill()
        NSGraphicsContext.restoreGraphicsState()
        return rep.representation(using: .png, properties: [:])!
    }()
    func red(_ task: WKURLSchemeTask) {
        frames += 1
        task.didReceive(HTTPURLResponse(url: task.request.url!, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": "image/png", "X-Vow-Frame": "\(frames)", "Cache-Control": "no-store"])!)
        task.didReceive(still)
        task.didFinish()
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Host: NSObject, WKScriptMessageHandlerWithReply, WKScriptMessageHandler, WKNavigationDelegate {
    let view: WKWebView
    let window: NSWindow
    var next = 0
    var waiting: [Int: (Any?, String?) -> Void] = [:]

    init(ui: URL, bridge: String, size: NSSize) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(ui), forURLScheme: "vow")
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
        view.load(URLRequest(url: URL(string: "vow://app/index.html")!))
    }

    // a door the page called: the runner answers it
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame else { replyHandler(nil, "only the app's own page may call its functions"); return }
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

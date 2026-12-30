import AppKit
import WebKit

@MainActor
private final class CampusWindow: NSWindow {
    weak var host: CampusHost?
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }

    override func sendEvent(_ event: NSEvent) {
        if host?.handle(event) != true { super.sendEvent(event) }
    }
}

@MainActor
private final class CampusHost: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private let url: URL
    private var window: CampusWindow!
    private var web: WKWebView!
    private var savedFrame: NSRect?
    private var previous: NSApplication.PresentationOptions?
    private var returnPoint: NSPoint?
    private var anchor: NSPoint?
    private var gesture = -Double.infinity
    private var dx = 0.0
    private var dy = 0.0
    private var pending = false
    private var spaceDown = false
    private var session = 0
    private var watchdog: Timer?
    private var closing = false
    private var playing: Bool { previous != nil }

    init(url: URL) {
        self.url = url
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "campus")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let frame = NSRect(x: 0, y: 0, width: min(1440, screen.width * 0.92), height: min(900, screen.height * 0.90))
        window = CampusWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "OpenPolyU 3D"
        window.collectionBehavior = [.fullScreenNone]
        window.isReleasedWhenClosed = false
        window.acceptsMouseMovedEvents = true
        window.contentMinSize = NSSize(width: 540, height: 360)
        window.contentView = web
        window.host = self
        window.delegate = self
        window.center()
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        web.load(URLRequest(url: url))
    }

    func handle(_ event: NSEvent) -> Bool {
        if (event.type == .keyDown || event.type == .keyUp) && event.keyCode == 49 {
            if event.type == .keyDown {
                if event.isARepeat { return spaceDown || (playing && !event.modifierFlags.contains(.command)) }
                if playing && !event.modifierFlags.contains(.command) {
                    gesture = event.timestamp
                    spaceDown = true
                    web.evaluateJavaScript("window.campusSpace(true);void 0", completionHandler: nil)
                    return true
                }
            } else if spaceDown {
                gesture = event.timestamp
                spaceDown = false
                web.evaluateJavaScript("window.campusSpace(false);void 0", completionHandler: nil)
                return true
            }
        }
        switch event.type {
        case .keyDown:
            if event.modifierFlags.contains(.command), [12, 13].contains(event.keyCode) {
                window.close()
                return true
            }
            if event.keyCode == 53, playing {
                pause(restore: true)
                return true
            }
            if !event.isARepeat { gesture = event.timestamp }
        case .leftMouseDown, .leftMouseUp, .flagsChanged, .keyUp:
            gesture = event.timestamp
        case .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged:
            if playing {
                if let anchor, abs(event.locationInWindow.x - anchor.x) > 6 || abs(event.locationInWindow.y - anchor.y) > 6 {
                    secureInput()
                    guard playing else { return true }
                }
                dx += event.deltaX
                dy += event.deltaY
                flush()
                return true
            }
        default: break
        }
        return false
    }

    private func flush() {
        guard playing, !pending, dx != 0 || dy != 0 else { return }
        let token = session
        let script = "window.campusInput(\(dx),\(dy));void 0"
        dx = 0
        dy = 0
        pending = true
        watchdog?.fireDate = Date(timeIntervalSinceNow: 2)
        web.evaluateJavaScript(script) { [weak self] _, error in
            guard let self, self.session == token else { return }
            self.pending = false
            self.watchdog?.fireDate = .distantFuture
            if error != nil { self.pause() } else { self.flush() }
        }
    }

    private func position(_ point: NSPoint) -> Bool {
        guard let primary = NSScreen.screens.first else { return false }
        return CGWarpMouseCursorPosition(CGPoint(x: point.x, y: primary.frame.maxY - point.y)) == .success
    }

    private func secureInput() {
        guard playing else { return }
        guard !closing, NSApp.isActive, window.isKeyWindow, let screen = window.screen,
              CGAssociateMouseAndMouseCursorPosition(0) == .success else {
            pause()
            return
        }
        var options: NSApplication.PresentationOptions = [.hideDock, .hideMenuBar, .disableCursorLocationAssistance]
        #if compiler(>=6.4)
        if #available(macOS 27.0, *) { options.insert(.disableScreenCornerInteractions) }
        #endif
        if NSApp.presentationOptions != options { NSApp.presentationOptions = options }
        let area = window.convertToScreen(web.convert(web.bounds, to: nil)).intersection(screen.frame.insetBy(dx: 48, dy: 48))
        guard !area.isEmpty else { pause(); return }
        let current = NSEvent.mouseLocation
        if !area.contains(current) {
            guard position(NSPoint(x: area.midX, y: area.midY)) else { pause(); return }
            if returnPoint == nil { returnPoint = current }
        }
        anchor = window.convertPoint(fromScreen: NSEvent.mouseLocation)
    }

    private func capture() {
        if playing { secureInput(); return }
        guard !closing, NSApp.isActive, window.isKeyWindow, ProcessInfo.processInfo.systemUptime - gesture < 2 else {
            pause()
            return
        }
        previous = NSApp.presentationOptions
        NSCursor.hide()
        secureInput()
        guard playing else { return }
        watchdog = Timer(timeInterval: 2, target: self, selector: #selector(timeout), userInfo: nil, repeats: true)
        if let watchdog {
            watchdog.fireDate = .distantFuture
            RunLoop.main.add(watchdog, forMode: .common)
        }
    }

    @objc private func timeout() {
        if pending { pause() }
    }

    private func releaseInput(restore: Bool = false) {
        guard let options = previous else { return }
        previous = nil
        session += 1
        pending = false
        dx = 0
        dy = 0
        watchdog?.invalidate()
        watchdog = nil
        if restore, NSApp.isActive, window.isKeyWindow, let returnPoint,
           window.convertToScreen(web.convert(web.bounds, to: nil)).contains(returnPoint) {
            _ = position(returnPoint)
        }
        returnPoint = nil
        anchor = nil
        CGAssociateMouseAndMouseCursorPosition(1)
        NSCursor.unhide()
        NSApp.presentationOptions = options
    }

    private func pause(restore: Bool = false) {
        spaceDown = false
        gesture = -.infinity
        releaseInput(restore: restore)
        if !closing { web?.evaluateJavaScript("window.campusPause?.();void 0", completionHandler: nil) }
    }

    private func resize() {
        if let savedFrame {
            self.savedFrame = nil
            window.styleMask = [.titled, .closable, .miniaturizable, .resizable]
            window.setFrame(savedFrame, display: true)
        } else if let frame = window.screen?.frame {
            savedFrame = window.frame
            window.styleMask = [.borderless]
            window.setFrame(frame, display: true)
        }
        window.makeFirstResponder(web)
        secureInput()
    }

    private func local(_ page: URL?) -> Bool {
        guard let page else { return false }
        return page.scheme == url.scheme && page.host == url.host && page.port == url.port &&
               (page.path.isEmpty ? "/" : page.path) == (url.path.isEmpty ? "/" : url.path) && page.user == nil && page.password == nil
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard !closing, message.webView === web, message.name == "campus", message.frameInfo.isMainFrame,
              origin.protocol == url.scheme, origin.host == url.host, origin.port == url.port,
              local(web.url), let command = message.body as? String else { return }
        switch command {
        case "play": capture()
        case "release": releaseInput(restore: true)
        case "fullscreen": resize()
        default: break
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        let allow = action.targetFrame?.isMainFrame == true && local(action.request.url)
        if allow {
            gesture = -.infinity
            spaceDown = false
            releaseInput()
        }
        decisionHandler(allow ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        spaceDown = false
        gesture = -.infinity
        releaseInput()
        if !closing { webView.reload() }
    }

    func windowDidResignKey(_ notification: Notification) { pause() }
    func applicationWillResignActive(_ notification: Notification) { pause() }
    func windowWillMiniaturize(_ notification: Notification) { pause() }
    func applicationWillTerminate(_ notification: Notification) { releaseInput() }

    func windowWillClose(_ notification: Notification) {
        closing = true
        releaseInput()
        web.configuration.userContentController.removeScriptMessageHandler(forName: "campus")
        web.stopLoading()
        NSApp.stop(nil)
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if !closing { window?.close() }
        return .terminateCancel
    }
}

@MainActor
func runCampus(_ url: URL) {
    guard url.scheme == "http", url.host == "127.0.0.1", url.port != nil else { return }
    let app = NSApplication.shared
    let host = CampusHost(url: url)
    app.setActivationPolicy(.regular)
    app.delegate = host
    withExtendedLifetime(host) { app.run() }
}

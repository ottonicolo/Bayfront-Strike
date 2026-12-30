import Foundation

let root = Bundle.main.bundleURL.deletingLastPathComponent()
let script = root.appendingPathComponent("tools/serve.py")
let server = Process()
let response = Pipe()
let lifetime = Pipe()
server.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
server.arguments = ["-IBu", script.path, "47914", "--owned"]
server.standardInput = lifetime
server.standardOutput = response
server.standardError = FileHandle.standardError
try server.run()

func stopServer() {
    try? lifetime.fileHandleForWriting.close()
    server.waitUntilExit()
}

let line = String(decoding: response.fileHandleForReading.availableData, as: UTF8.self)
guard let url = URL(string: line.trimmingCharacters(in: .whitespacesAndNewlines)),
      url.scheme == "http", url.host == "127.0.0.1", url.port != nil, url.path == "/" else {
    stopServer()
    exit(1)
}
if CommandLine.arguments.contains("--check-server") {
    let wanted = try Data(contentsOf: root.appendingPathComponent("site/app.js"))
    let actual = try Data(contentsOf: url.appendingPathComponent("app.js"))
    stopServer()
    guard actual == wanted else { exit(2) }
    print("Local app.js verified")
} else {
    runCampus(url)
    stopServer()
}

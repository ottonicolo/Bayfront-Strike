import AppKit
import Foundation

let official = URL(string: "https://ottonicolo.github.io/PolyU-Battleground/")!
let local = Bundle.main.bundleURL.deletingLastPathComponent()
    .appendingPathComponent("release", isDirectory: true)
    .appendingPathComponent("PolyU Battleground", isDirectory: true)
    .appendingPathComponent("Start.html", isDirectory: false)
let present = (try? local.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true
let entry = present && FileManager.default.isReadableFile(atPath: local.path) ? local : official

if CommandLine.arguments.contains("--check-only") || CommandLine.arguments.contains("--check-entry") {
    print(entry.absoluteString)
    exit(0)
}
if CommandLine.arguments.dropFirst().contains(where: { $0.hasPrefix("--") }) {
    exit(64)
}

let workspace = NSWorkspace.shared
guard let browser = workspace.urlForApplication(toOpen: official) else { exit(69) }
let configuration = NSWorkspace.OpenConfiguration()
configuration.createsNewApplicationInstance = false
workspace.open([entry], withApplicationAt: browser, configuration: configuration) { _, error in
    exit(error == nil ? 0 : 1)
}
dispatchMain()

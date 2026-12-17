import Foundation

/// Användarens bevakningsinställningar, sparade i UserDefaults.
struct WatchSettings: Codable, Equatable {
    var cpvCodes: Set<String> = CPV.defaultSelected
    var keywords: [String] = ["underhållsbeläggning", "beläggning", "asfalt", "slitlager", "vägunderhåll"]
    /// Om true visas bara annonser vars titel matchar något nyckelord (utöver CPV-träffarna).
    var requireKeyword: Bool = false
    var country: String = "SWE"
    var daysBack: Int = 90
    var notifyNew: Bool = true
    var remindDaysBeforeDeadline: Int = 3

    private static let key = "watchSettings.v1"

    static func load() -> WatchSettings {
        guard let data = UserDefaults.standard.data(forKey: key),
              let s = try? JSONDecoder().decode(WatchSettings.self, from: data) else { return WatchSettings() }
        return s
    }

    func save() {
        if let data = try? JSONEncoder().encode(self) {
            UserDefaults.standard.set(data, forKey: Self.key)
        }
    }

    func matchesKeyword(_ text: String) -> Bool {
        let t = text.lowercased()
        return keywords.contains { !$0.isEmpty && t.contains($0.lowercased()) }
    }
}

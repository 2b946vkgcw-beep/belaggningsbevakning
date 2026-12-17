import Foundation
import SwiftData

/// En upphandling (annons) som appen har hittat och sparat lokalt.
@Model
final class Tender {
    @Attribute(.unique) var id: String          // TED:s publiceringsnummer, t.ex. "123456-2026"
    var title: String
    var buyer: String
    var city: String
    var publishedAt: Date?
    var deadline: Date?
    var cpvCodes: [String]
    var noticeType: String
    var url: String
    var firstSeen: Date
    var isStarred: Bool
    var isRead: Bool
    var note: String

    init(id: String, title: String, buyer: String, city: String, publishedAt: Date?,
         deadline: Date?, cpvCodes: [String], noticeType: String, url: String) {
        self.id = id
        self.title = title
        self.buyer = buyer
        self.city = city
        self.publishedAt = publishedAt
        self.deadline = deadline
        self.cpvCodes = cpvCodes
        self.noticeType = noticeType
        self.url = url
        self.firstSeen = .now
        self.isStarred = false
        self.isRead = false
        self.note = ""
    }

    var isOpen: Bool {
        guard let deadline else { return true }
        return deadline >= Calendar.current.startOfDay(for: .now)
    }

    var daysLeft: Int? {
        guard let deadline else { return nil }
        return Calendar.current.dateComponents([.day],
            from: Calendar.current.startOfDay(for: .now),
            to: Calendar.current.startOfDay(for: deadline)).day
    }
}

/// CPV-koder som rör beläggning och vägunderhåll.
enum CPV {
    static let all: [(code: String, name: String)] = [
        ("45233220", "Ytbeläggningsarbeten för vägar"),
        ("45233222", "Beläggnings- och asfalteringsarbeten"),
        ("45233223", "Omläggning av körbanor"),
        ("45233251", "Omläggning av beläggning"),
        ("45233252", "Ytbeläggning av gator"),
        ("45233141", "Vägunderhållsarbeten"),
        ("45233142", "Vägreparationsarbeten"),
        ("45233200", "Diverse ytbeläggningsarbeten"),
        ("44113620", "Asfalt"),
    ]
    static let defaultSelected: Set<String> = ["45233220", "45233222", "45233223", "45233251", "45233252", "45233141", "45233142"]

    static func name(for code: String) -> String {
        all.first { code.hasPrefix($0.code) }?.name ?? code
    }
}

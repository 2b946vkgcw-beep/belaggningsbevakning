import Foundation
import SwiftData

/// Hämtar från TED och slår ihop med det som redan finns sparat. Returnerar nya annonser.
@MainActor
enum TenderSync {
    static var lastSync: Date? {
        get { UserDefaults.standard.object(forKey: "lastSync") as? Date }
        set { UserDefaults.standard.set(newValue, forKey: "lastSync") }
    }

    @discardableResult
    static func refresh(context: ModelContext) async throws -> [Tender] {
        let settings = WatchSettings.load()
        let dtos = try await TEDClient().search(settings: settings)
        let filtered = settings.requireKeyword ? dtos.filter { settings.matchesKeyword($0.title) } : dtos
        let isFirstSync = lastSync == nil

        var newOnes: [Tender] = []
        for dto in filtered {
            let id = dto.id
            let existing = try context.fetch(FetchDescriptor<Tender>(predicate: #Predicate { $0.id == id })).first
            if let t = existing {
                t.title = dto.title
                t.buyer = dto.buyer
                t.city = dto.city
                t.deadline = dto.deadline ?? t.deadline
                t.cpvCodes = dto.cpvCodes
                t.url = dto.url
            } else {
                let t = Tender(id: dto.id, title: dto.title, buyer: dto.buyer, city: dto.city,
                               publishedAt: dto.publishedAt, deadline: dto.deadline,
                               cpvCodes: dto.cpvCodes, noticeType: dto.noticeType, url: dto.url)
                if isFirstSync { t.isRead = true }   // första hämtningen räknas inte som "nytt"
                context.insert(t)
                newOnes.append(t)
            }
        }
        try context.save()
        lastSync = .now
        return isFirstSync ? [] : newOnes
    }
}

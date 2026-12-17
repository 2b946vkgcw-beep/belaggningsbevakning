import Foundation

/// Hämtar upphandlingsannonser från TED (Tenders Electronic Daily), EU:s öppna annons-API.
/// Dokumentation: https://docs.ted.europa.eu/api/latest/search.html  (ingen API-nyckel krävs för sökning)
///
/// Obs: TED innehåller upphandlingar över EU:s tröskelvärden samt frivilligt annonserade.
/// Mindre kommunala beläggningsupphandlingar under tröskelvärdet finns i svenska annonsdatabaser
/// (t.ex. e-Avrop, Mercell/TendSign, Kommers Annons) – se README för hur fler källor läggs till.
struct TEDClient {
    struct NoticeDTO {
        let id: String
        let title: String
        let buyer: String
        let city: String
        let publishedAt: Date?
        let deadline: Date?
        let cpvCodes: [String]
        let noticeType: String
        let url: String
    }

    enum TEDError: LocalizedError {
        case http(Int, String)
        var errorDescription: String? {
            switch self {
            case .http(let code, let body): return "TED svarade med \(code): \(body.prefix(300))"
            }
        }
    }

    private let endpoint = URL(string: "https://api.ted.europa.eu/v3/notices/search")!

    private let fields = [
        "publication-number", "notice-title", "buyer-name", "buyer-city",
        "publication-date", "deadline-receipt-tender-date-lot", "deadline-receipt-request",
        "classification-cpv", "notice-type", "links",
    ]

    func buildQuery(settings: WatchSettings) -> String {
        let since = Calendar.current.date(byAdding: .day, value: -settings.daysBack, to: .now) ?? .now
        let f = DateFormatter()
        f.dateFormat = "yyyyMMdd"
        f.locale = Locale(identifier: "en_US_POSIX")
        let codes = settings.cpvCodes.sorted().joined(separator: " ")
        return "classification-cpv IN (\(codes)) AND buyer-country = \(settings.country) "
             + "AND publication-date >= \(f.string(from: since)) SORT BY publication-date DESC"
    }

    func search(settings: WatchSettings, maxPages: Int = 4) async throws -> [NoticeDTO] {
        var result: [NoticeDTO] = []
        let query = buildQuery(settings: settings)
        for page in 1...maxPages {
            var req = URLRequest(url: endpoint)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue("application/json", forHTTPHeaderField: "Accept")
            let body: [String: Any] = [
                "query": query,
                "fields": fields,
                "page": page,
                "limit": 100,
                "scope": "ALL",
                "paginationMode": "PAGE_NUMBER",
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
            let (data, response) = try await URLSession.shared.data(for: req)
            if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
                throw TEDError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "")
            }
            let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] ?? [:]
            let notices = json["notices"] as? [[String: Any]] ?? []
            result += notices.compactMap(parse)
            let total = json["totalNoticeCount"] as? Int ?? 0
            if notices.count < 100 || result.count >= total { break }
        }
        return result
    }

    // MARK: - Tolkning av TED:s flerspråkiga fält

    private func parse(_ n: [String: Any]) -> NoticeDTO? {
        guard let id = n["publication-number"] as? String else { return nil }
        let title = localized(n["notice-title"]) ?? "Utan titel"
        let buyer = localized(n["buyer-name"]) ?? "Okänd beställare"
        let city = localized(n["buyer-city"]) ?? ""
        let published = strings(n["publication-date"]).compactMap(parseDate).first
        let deadlines = (strings(n["deadline-receipt-tender-date-lot"]) + strings(n["deadline-receipt-request"]))
            .compactMap(parseDate)
        let cpv = Array(Set(strings(n["classification-cpv"]))).sorted()
        let type = strings(n["notice-type"]).first ?? ""
        var url = "https://ted.europa.eu/sv/notice/-/detail/\(id)"
        if let links = n["links"] as? [String: Any], let html = links["html"] as? [String: Any],
           let sv = (html["SWE"] ?? html["swe"] ?? html["ENG"]) as? String {
            url = sv
        }
        return NoticeDTO(id: id, title: title, buyer: buyer, city: city, publishedAt: published,
                         deadline: deadlines.min(), cpvCodes: cpv, noticeType: type, url: url)
    }

    /// Fälten kommer som sträng, lista eller {"swe": [...], "eng": [...]}. Föredra svenska.
    private func localized(_ value: Any?) -> String? {
        if let dict = value as? [String: Any] {
            for lang in ["swe", "SWE", "eng", "ENG"] {
                if let s = strings(dict[lang]).first { return s }
            }
            return dict.values.lazy.compactMap { strings($0).first }.first
        }
        return strings(value).first
    }

    private func strings(_ value: Any?) -> [String] {
        switch value {
        case let s as String: return [s]
        case let arr as [Any]: return arr.flatMap { strings($0) }
        case let dict as [String: Any]: return dict.values.flatMap { strings($0) }
        default: return []
        }
    }

    /// TED-datum ser ut som "2026-03-14+01:00" eller "2026-03-14T12:00:00+01:00".
    private func parseDate(_ s: String) -> Date? {
        let day = String(s.prefix(10))
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "Europe/Stockholm")
        f.dateFormat = "yyyy-MM-dd"
        return f.date(from: day)
    }
}

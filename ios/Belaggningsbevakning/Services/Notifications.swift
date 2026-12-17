import Foundation
import UserNotifications
import BackgroundTasks
import SwiftData

enum Notifier {
    static func requestPermission() async {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
    }

    static func notifyNew(_ tenders: [Tender]) {
        guard WatchSettings.load().notifyNew, !tenders.isEmpty else { return }
        let content = UNMutableNotificationContent()
        if tenders.count == 1, let t = tenders.first {
            content.title = "Ny upphandling: \(t.buyer)"
            content.body = t.title
        } else {
            content.title = "\(tenders.count) nya beläggningsupphandlingar"
            content.body = tenders.prefix(3).map { "• \($0.buyer)" }.joined(separator: "\n")
        }
        content.sound = .default
        let req = UNNotificationRequest(identifier: "new-\(UUID().uuidString)", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req)
    }

    /// Påminnelse X dagar före sista anbudsdag för en bevakad upphandling.
    static func scheduleDeadlineReminder(for t: Tender) {
        let id = "deadline-\(t.id)"
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [id])
        guard t.isStarred, let deadline = t.deadline else { return }
        let days = WatchSettings.load().remindDaysBeforeDeadline
        guard let fire = Calendar.current.date(byAdding: .day, value: -days, to: deadline),
              fire > .now else { return }
        var comps = Calendar.current.dateComponents([.year, .month, .day], from: fire)
        comps.hour = 8
        let content = UNMutableNotificationContent()
        content.title = "Sista anbudsdag om \(days) dagar"
        content.body = "\(t.buyer): \(t.title)"
        content.sound = .default
        center.add(UNNotificationRequest(identifier: id, content: content,
                                         trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)))
    }
}

/// Bakgrundshämtning – iOS bestämmer exakt när, oftast några gånger per dygn.
enum BackgroundRefresh {
    static let taskID = "se.example.belaggningsbevakning.refresh"

    static func schedule() {
        let req = BGAppRefreshTaskRequest(identifier: taskID)
        req.earliestBeginDate = Date(timeIntervalSinceNow: 4 * 3600)
        try? BGTaskScheduler.shared.submit(req)
    }

    @MainActor
    static func run(container: ModelContainer) async {
        schedule()
        if let new = try? await TenderSync.refresh(context: container.mainContext) {
            Notifier.notifyNew(new)
        }
    }
}

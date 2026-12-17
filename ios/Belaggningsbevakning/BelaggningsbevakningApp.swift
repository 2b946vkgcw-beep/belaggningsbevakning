import SwiftUI
import SwiftData

@main
struct BelaggningsbevakningApp: App {
    let container: ModelContainer = {
        do { return try ModelContainer(for: Tender.self) }
        catch { fatalError("Kunde inte skapa databasen: \(error)") }
    }()

    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .task { await Notifier.requestPermission() }
        }
        .modelContainer(container)
        .backgroundTask(.appRefresh(BackgroundRefresh.taskID)) {
            await BackgroundRefresh.run(container: container)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { BackgroundRefresh.schedule() }
        }
    }
}

struct RootView: View {
    var body: some View {
        TabView {
            TenderListView(mode: .all)
                .tabItem { Label("Upphandlingar", systemImage: "road.lanes") }
            TenderListView(mode: .starred)
                .tabItem { Label("Bevakade", systemImage: "star") }
            SettingsView()
                .tabItem { Label("Inställningar", systemImage: "slider.horizontal.3") }
        }
    }
}

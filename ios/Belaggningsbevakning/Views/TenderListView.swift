import SwiftUI
import SwiftData

struct TenderListView: View {
    enum Mode { case all, starred }
    let mode: Mode

    @Environment(\.modelContext) private var context
    @Query(sort: \Tender.publishedAt, order: .reverse) private var tenders: [Tender]
    @State private var search = ""
    @State private var onlyOpen = true
    @State private var loading = false
    @State private var error: String?

    private var visible: [Tender] {
        tenders.filter { t in
            (mode == .all || t.isStarred)
            && (!onlyOpen || t.isOpen)
            && (search.isEmpty
                || t.title.localizedCaseInsensitiveContains(search)
                || t.buyer.localizedCaseInsensitiveContains(search)
                || t.city.localizedCaseInsensitiveContains(search))
        }
        .sorted { a, b in
            mode == .starred ? (a.deadline ?? .distantFuture) < (b.deadline ?? .distantFuture)
                             : (a.publishedAt ?? .distantPast) > (b.publishedAt ?? .distantPast)
        }
    }

    var body: some View {
        NavigationStack {
            List {
                if let error {
                    Section { Text(error).font(.footnote).foregroundStyle(.red) }
                }
                ForEach(visible) { t in
                    NavigationLink(value: t) { TenderRow(tender: t) }
                        .swipeActions(edge: .leading) {
                            Button { toggleStar(t) } label: {
                                Label(t.isStarred ? "Sluta bevaka" : "Bevaka",
                                      systemImage: t.isStarred ? "star.slash" : "star")
                            }.tint(.yellow)
                        }
                }
                if visible.isEmpty && !loading {
                    ContentUnavailableView(
                        mode == .starred ? "Inga bevakade upphandlingar" : "Inga träffar",
                        systemImage: mode == .starred ? "star" : "magnifyingglass",
                        description: Text(mode == .starred
                            ? "Svep höger på en upphandling för att bevaka den."
                            : "Dra nedåt för att hämta från TED."))
                }
            }
            .navigationTitle(mode == .starred ? "Bevakade" : "Beläggning")
            .navigationDestination(for: Tender.self) { TenderDetailView(tender: $0) }
            .searchable(text: $search, prompt: "Sök beställare, ort, titel")
            .refreshable { await refresh() }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Toggle(isOn: $onlyOpen) { Image(systemName: "clock") }
                        .toggleStyle(.button)
                        .accessibilityLabel("Visa bara öppna")
                }
                if loading { ToolbarItem(placement: .topBarLeading) { ProgressView() } }
            }
            .safeAreaInset(edge: .bottom) {
                if mode == .all, let last = TenderSync.lastSync {
                    Text("Senast uppdaterad \(last.formatted(.relative(presentation: .named)))")
                        .font(.caption2).foregroundStyle(.secondary).padding(4)
                }
            }
            .task { if mode == .all && tenders.isEmpty { await refresh() } }
        }
    }

    private func refresh() async {
        loading = true
        defer { loading = false }
        do {
            let new = try await TenderSync.refresh(context: context)
            Notifier.notifyNew(new)
            error = nil
        } catch {
            self.error = "Kunde inte hämta: \(error.localizedDescription)"
        }
    }

    private func toggleStar(_ t: Tender) {
        t.isStarred.toggle()
        Notifier.scheduleDeadlineReminder(for: t)
    }
}

struct TenderRow: View {
    let tender: Tender

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                if !tender.isRead { Circle().fill(.blue).frame(width: 8, height: 8) }
                Text(tender.buyer).font(.subheadline.weight(.semibold)).lineLimit(1)
                Spacer()
                if tender.isStarred { Image(systemName: "star.fill").foregroundStyle(.yellow) }
            }
            Text(tender.title).font(.body).lineLimit(2)
            HStack(spacing: 8) {
                if !tender.city.isEmpty { Label(tender.city, systemImage: "mappin").lineLimit(1) }
                if let p = tender.publishedAt { Text(p, format: .dateTime.day().month(.abbreviated)) }
                Spacer()
                DeadlineBadge(tender: tender)
            }
            .font(.caption).foregroundStyle(.secondary)
        }
        .padding(.vertical, 2)
    }
}

struct DeadlineBadge: View {
    let tender: Tender
    var body: some View {
        if let d = tender.daysLeft {
            let color: Color = d < 0 ? .gray : d <= 3 ? .red : d <= 10 ? .orange : .green
            Text(d < 0 ? "Stängd" : d == 0 ? "Idag" : "\(d) dagar kvar")
                .font(.caption2.weight(.bold))
                .padding(.horizontal, 6).padding(.vertical, 2)
                .background(color.opacity(0.15), in: Capsule())
                .foregroundStyle(color)
        }
    }
}

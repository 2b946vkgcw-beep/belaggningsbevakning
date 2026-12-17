import SwiftUI

struct TenderDetailView: View {
    @Bindable var tender: Tender

    var body: some View {
        Form {
            Section {
                Text(tender.title).font(.headline)
                LabeledContent("Beställare", value: tender.buyer)
                if !tender.city.isEmpty { LabeledContent("Ort", value: tender.city) }
                if let p = tender.publishedAt {
                    LabeledContent("Publicerad", value: p.formatted(date: .long, time: .omitted))
                }
                if let d = tender.deadline {
                    LabeledContent("Sista anbudsdag") {
                        VStack(alignment: .trailing) {
                            Text(d.formatted(date: .long, time: .omitted))
                            DeadlineBadge(tender: tender)
                        }
                    }
                }
                LabeledContent("Annons-ID", value: tender.id)
            }

            Section("CPV-koder") {
                ForEach(tender.cpvCodes, id: \.self) { code in
                    LabeledContent(code, value: CPV.name(for: code))
                }
            }

            Section {
                Toggle("Bevaka (påminn före sista anbudsdag)", isOn: $tender.isStarred)
                    .onChange(of: tender.isStarred) { Notifier.scheduleDeadlineReminder(for: tender) }
                if let url = URL(string: tender.url) {
                    Link(destination: url) { Label("Öppna annonsen i TED", systemImage: "safari") }
                    ShareLink(item: url) { Label("Dela", systemImage: "square.and.arrow.up") }
                }
            }

            Section("Anteckningar") {
                TextField("T.ex. mängder, platsbesök, kalkylansvarig…", text: $tender.note, axis: .vertical)
                    .lineLimit(3...10)
            }
        }
        .navigationTitle("Upphandling")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { tender.isRead = true }
    }
}

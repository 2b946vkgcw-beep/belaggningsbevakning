import SwiftUI

struct SettingsView: View {
    @State private var settings = WatchSettings.load()
    @State private var newKeyword = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    ForEach(CPV.all, id: \.code) { item in
                        Toggle(isOn: binding(for: item.code)) {
                            VStack(alignment: .leading) {
                                Text(item.name)
                                Text(item.code).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                } header: { Text("CPV-koder som bevakas") }
                  footer: { Text("Upphandlingar i TED som är märkta med någon av dessa koder hämtas.") }

                Section {
                    ForEach(settings.keywords, id: \.self) { Text($0) }
                        .onDelete { settings.keywords.remove(atOffsets: $0) }
                    HStack {
                        TextField("Lägg till nyckelord", text: $newKeyword)
                            .textInputAutocapitalization(.never)
                            .onSubmit(addKeyword)
                        Button("Lägg till", action: addKeyword).disabled(newKeyword.isEmpty)
                    }
                    Toggle("Kräv nyckelord i titeln", isOn: $settings.requireKeyword)
                } header: { Text("Nyckelord") }
                  footer: { Text("Med \"Kräv nyckelord\" påslaget visas bara annonser vars titel innehåller något av orden.") }

                Section("Sökning") {
                    Stepper("Hämta senaste \(settings.daysBack) dagarna", value: $settings.daysBack, in: 14...365, step: 14)
                    Picker("Land", selection: $settings.country) {
                        Text("Sverige").tag("SWE")
                        Text("Norge").tag("NOR")
                        Text("Finland").tag("FIN")
                        Text("Danmark").tag("DNK")
                    }
                }

                Section("Notiser") {
                    Toggle("Notis vid nya upphandlingar", isOn: $settings.notifyNew)
                    Stepper("Påminn \(settings.remindDaysBeforeDeadline) dagar före sista anbudsdag",
                            value: $settings.remindDaysBeforeDeadline, in: 1...14)
                }

                Section("Om datakällan") {
                    Text("Data hämtas från TED (ted.europa.eu), EU:s officiella annonsdatabas. Upphandlingar under EU:s tröskelvärden annonseras ofta bara i svenska annonsdatabaser och syns därför inte alltid här.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Inställningar")
            .onChange(of: settings) { _, new in new.save() }
        }
    }

    private func binding(for code: String) -> Binding<Bool> {
        Binding(
            get: { settings.cpvCodes.contains(code) },
            set: { on in
                if on { settings.cpvCodes.insert(code) }
                else if settings.cpvCodes.count > 1 { settings.cpvCodes.remove(code) }
            })
    }

    private func addKeyword() {
        let k = newKeyword.trimmingCharacters(in: .whitespaces).lowercased()
        if !k.isEmpty && !settings.keywords.contains(k) { settings.keywords.append(k) }
        newKeyword = ""
    }
}

import SwiftUI

/// Seitenleiste des Coaches: Feedback zur letzten Übung, Tagesplan, Fragen.
struct CoachPanel: View {
    @ObservedObject var coach: CoachModel
    let openRoute: (String) -> Void

    @State private var question = ""

    private let suggestions = [
        "Was ist eine Ghost Note?",
        "Wie übe ich besseres Timing?",
        "Was bedeutet ii-V-I?",
        "Warum soll ich langsam üben?",
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                statusBanner
                feedbackSection
                planSection
                chatSection
                Toggle("Nach jeder Übung kurz melden", isOn: $coach.autoFeedback)
                    .font(.callout)
                    .padding(.horizontal, 4)
            }
            .padding()
        }
        .onAppear {
            coach.refreshStatus()
            if coach.plan.isEmpty { coach.makePlan() }
        }
    }

    // MARK: Status

    private var statusBanner: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: coach.status.available ? "apple.intelligence" : "lightbulb")
                .foregroundStyle(coach.status.available ? Color.purple : Color.orange)
            Text(coach.status.text)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 10))
    }

    // MARK: Feedback

    private var feedbackSection: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 8) {
                if let a = coach.lastAttempt {
                    Text(a.summary(catalog: coach.catalog))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                    if coach.isFeedbackWorking {
                        ProgressView("Coach hört sich das an …").controlSize(.small)
                    } else if !coach.feedbackText.isEmpty {
                        Text(coach.feedbackText).fixedSize(horizontal: false, vertical: true)
                            .textSelection(.enabled)
                    }
                    Button(coach.feedbackText.isEmpty ? "Feedback holen" : "Nochmal bewerten") {
                        coach.giveFeedback()
                    }
                    .disabled(coach.isFeedbackWorking)
                } else {
                    Text("Sobald du eine Übung beendest, sage ich dir hier, was gut lief und was als Nächstes dran ist.")
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } label: {
            Label("Nach der Übung", systemImage: "waveform")
        }
    }

    // MARK: Tagesplan

    private var planSection: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 10) {
                Picker("Zeit heute", selection: $coach.planMinutes) {
                    Text("20 Min").tag(20)
                    Text("30 Min").tag(30)
                    Text("45 Min").tag(45)
                }
                .pickerStyle(.segmented)
                .onChange(of: coach.planMinutes) { _, _ in coach.makePlan() }

                ForEach(coach.plan) { item in
                    HStack(alignment: .top, spacing: 10) {
                        Text("\(item.minutes)′")
                            .font(.callout.monospacedDigit().bold())
                            .frame(width: 34, alignment: .trailing)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.title).font(.callout.bold())
                                .fixedSize(horizontal: false, vertical: true)
                            Text(item.detail).font(.caption).foregroundStyle(.secondary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        Spacer(minLength: 4)
                        if let route = item.route {
                            Button("Los") { openRoute(route) }
                                .buttonStyle(.bordered)
                                .controlSize(.small)
                        }
                    }
                }

                if coach.isPlanWorking {
                    ProgressView("Coach denkt nach …").controlSize(.small)
                } else if !coach.planComment.isEmpty {
                    Text(coach.planComment)
                        .font(.callout)
                        .italic()
                        .fixedSize(horizontal: false, vertical: true)
                        .textSelection(.enabled)
                }

                Button("Plan neu erstellen") { coach.makePlan() }
                    .disabled(coach.isPlanWorking)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } label: {
            Label("Plan für heute", systemImage: "calendar")
        }
    }

    // MARK: Fragen

    private var chatSection: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 10) {
                if coach.chat.isEmpty {
                    Text("Frag mich zu Theorie, Technik oder zum Üben:")
                        .font(.caption).foregroundStyle(.secondary)
                    FlowButtons(items: suggestions) { coach.ask($0) }
                }
                ForEach(coach.chat) { msg in
                    Text(msg.text)
                        .fixedSize(horizontal: false, vertical: true)
                        .textSelection(.enabled)
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: msg.fromUser ? .trailing : .leading)
                        .background(msg.fromUser ? Color.accentColor.opacity(0.18) : Color.secondary.opacity(0.12),
                                    in: RoundedRectangle(cornerRadius: 10))
                }
                if coach.isChatWorking {
                    ProgressView().controlSize(.small)
                }
                HStack {
                    TextField("Deine Frage …", text: $question)
                        .textFieldStyle(.roundedBorder)
                        .onSubmit(send)
                    Button(action: send) { Image(systemName: "paperplane.fill") }
                        .disabled(question.trimmingCharacters(in: .whitespaces).isEmpty || coach.isChatWorking)
                        .accessibilityLabel("Senden")
                }
                if !coach.chat.isEmpty {
                    Button("Gespräch leeren", role: .destructive) { coach.clearChat() }
                        .font(.caption)
                        .buttonStyle(.borderless)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } label: {
            Label("Frag den Coach", systemImage: "questionmark.bubble")
        }
    }

    private func send() {
        coach.ask(question)
        question = ""
    }
}

/// Vorschläge als kleine Knöpfe untereinander.
private struct FlowButtons: View {
    let items: [String]
    let action: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(items, id: \.self) { item in
                Button(item) { action(item) }
                    .buttonStyle(.bordered)
                    .controlSize(.small)
            }
        }
    }
}

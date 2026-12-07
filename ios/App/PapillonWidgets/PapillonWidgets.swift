import WidgetKit
import SwiftUI
import ActivityKit

struct CourseActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var subjectTitle: String
        var room: String
        var teacher: String
        var emoji: String
        var startTime: Date
        var endTime: Date
    }
    var courseCode: String
}

struct PapillonEntry: TimelineEntry {
    let date: Date
    let currentOrNext: WidgetCourse?
    let dayCourses: [WidgetCourse]
    let isTomorrow: Bool
}

struct PapillonTimelineProvider: TimelineProvider {
    func placeholder(in context: Context) -> PapillonEntry {
        let sample = WidgetCourse(
            id: "sample",
            title: "Traitement de données",
            code: "SAE105",
            courseType: "TP",
            start: Date(),
            end: Date().addingTimeInterval(5400),
            room: "C276",
            teacher: "COQUIN DIDIER",
            emoji: "💻",
            color: Color(red: 0.11, green: 0.55, blue: 0.58)
        )
        return PapillonEntry(date: Date(), currentOrNext: sample, dayCourses: [sample], isTomorrow: false)
    }

    func getSnapshot(in context: Context, completion: @escaping (PapillonEntry) -> Void) {
        Task {
            let entry = await makeEntry(for: Date())
            completion(entry)
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PapillonEntry>) -> Void) {
        Task {
            let now = Date()
            let entry = await makeEntry(for: now)
            let refreshDate = Calendar.current.date(byAdding: .minute, value: 15, to: now) ?? now.addingTimeInterval(900)
            completion(Timeline(entries: [entry], policy: .after(refreshDate)))
        }
    }

    private func makeEntry(for now: Date) async -> PapillonEntry {
        let all = await AdeScheduleFetcher.fetchCourses()
        let cal = Calendar.current

        let current = all.first { $0.start <= now && $0.end > now }
        let next = all.first { $0.start > now }
        let hero = current ?? next

        let todayCourses = all.filter { cal.isDate($0.start, inSameDayAs: now) && $0.end > now }
        if !todayCourses.isEmpty {
            return PapillonEntry(date: now, currentOrNext: hero, dayCourses: todayCourses, isTomorrow: false)
        }

        if let nextCourse = next {
            let nextDayCourses = all.filter { cal.isDate($0.start, inSameDayAs: nextCourse.start) }
            return PapillonEntry(date: now, currentOrNext: hero, dayCourses: nextDayCourses, isTomorrow: true)
        }

        return PapillonEntry(date: now, currentOrNext: nil, dayCourses: [], isTomorrow: false)
    }
}

private func timeString(_ date: Date) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "fr_FR")
    f.timeZone = TimeZone(identifier: "Europe/Paris")
    f.dateFormat = "HH:mm"
    return f.string(from: date)
}

// MARK: - Lock Screen & Home Screen Widget Views
struct PapillonWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    var entry: PapillonEntry

    var body: some View {
        switch family {
        case .accessoryRectangular:
            lockScreenRectangular
        case .accessoryInline:
            lockScreenInline
        case .systemSmall:
            homeSmall
        default:
            homeMedium
        }
    }

    private var lockScreenRectangular: some View {
        Group {
            if let course = entry.currentOrNext {
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(course.emoji) \(course.title)")
                        .font(.headline)
                        .lineLimit(1)
                    Text("\(timeString(course.start)) – \(timeString(course.end))")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Label(course.room, systemImage: "mappin.and.ellipse")
                        .font(.caption.weight(.semibold))
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Papillon USMB")
                        .font(.headline)
                    Text("Aucun cours à venir")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .containerBackground(.clear, for: .widget)
    }

    private var lockScreenInline: some View {
        Group {
            if let course = entry.currentOrNext {
                Text("\(timeString(course.start)) \(course.title) · \(course.room)")
            } else {
                Text("Aucun cours à venir")
            }
        }
        .containerBackground(.clear, for: .widget)
    }

    private var homeSmall: some View {
        Group {
            if let course = entry.currentOrNext {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        Capsule()
                            .fill(course.color)
                            .frame(width: 4, height: 18)
                        Text(course.start <= entry.date ? "EN COURS" : "PROCHAIN")
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(course.color)
                    }
                    Text(course.title)
                        .font(.subheadline.weight(.bold))
                        .lineLimit(2)
                    Spacer(minLength: 0)
                    Text("\(timeString(course.start)) – \(timeString(course.end))")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Label(course.room, systemImage: "mappin.and.ellipse")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(course.color)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                Text("Aucun cours prévu")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.secondary)
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }

    private var homeMedium: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.isTomorrow ? "DEMAIN" : "AUJ.")
                    .font(.caption2.weight(.heavy))
                    .foregroundStyle(Color(red: 0.60, green: 0.36, blue: 0.02))
                Text(dayNumberString)
                    .font(.title.weight(.semibold))
            }
            .frame(width: 54, alignment: .leading)

            if entry.dayCourses.isEmpty {
                VStack(alignment: .leading) {
                    Spacer()
                    Text("Aucun cours prévu")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Spacer()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                VStack(alignment: .leading, spacing: 7) {
                    ForEach(entry.dayCourses.prefix(3)) { course in
                        HStack(spacing: 8) {
                            Capsule()
                                .fill(course.color)
                                .frame(width: 3.5)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(course.title)
                                    .font(.caption.weight(.bold))
                                    .lineLimit(1)
                                Text(detailLine(for: course))
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                            }
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }

    private var dayNumberString: String {
        let targetDate = entry.dayCourses.first?.start ?? entry.date
        let day = Calendar.current.component(.day, from: targetDate)
        return "\(day)"
    }

    private func detailLine(for c: WidgetCourse) -> String {
        let base = "\(timeString(c.start)) – \(timeString(c.end)) · \(c.room)"
        return c.teacher.isEmpty ? base : "\(base) · \(c.teacher)"
    }
}

struct PapillonScheduleWidget: Widget {
    let kind: String = "PapillonScheduleWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PapillonTimelineProvider()) { entry in
            PapillonWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Emploi du temps Papillon")
        .description("Prochain cours, salle et horaires en direct depuis ADE USMB.")
        .supportedFamilies([.accessoryRectangular, .accessoryInline, .systemSmall, .systemMedium])
    }
}

struct PapillonLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CourseActivityAttributes.self) { context in
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(context.state.emoji)
                        .font(.title2)
                    Spacer()
                    VStack(alignment: .trailing, spacing: 1) {
                        Text("Se termine dans")
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(.orange)
                        Text(timerInterval: context.state.startTime...context.state.endTime, countsDown: true)
                            .font(.headline.weight(.bold))
                            .monospacedDigit()
                            .foregroundStyle(.yellow)
                    }
                }
                Text(context.state.subjectTitle)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(.white)
                Text("\(context.state.room) · \(context.state.teacher)")
                    .font(.caption)
                    .foregroundStyle(.yellow.opacity(0.85))
            }
            .padding(14)
            .activityBackgroundTint(Color(red: 0.08, green: 0.06, blue: 0.04))
            .activitySystemActionForegroundColor(.yellow)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.state.emoji).font(.title2)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: context.state.startTime...context.state.endTime, countsDown: true)
                        .font(.headline.weight(.bold))
                        .monospacedDigit()
                        .foregroundStyle(.yellow)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.state.subjectTitle).font(.subheadline.weight(.bold))
                        Text("\(context.state.room) · \(context.state.teacher)").font(.caption).foregroundStyle(.secondary)
                    }
                }
            } compactLeading: {
                Text(context.state.emoji)
            } compactTrailing: {
                Text(context.state.room).font(.caption2.weight(.bold))
            } minimal: {
                Text(context.state.emoji)
            }
        }
    }
}

@main
struct PapillonWidgetBundle: WidgetBundle {
    var body: some Widget {
        PapillonScheduleWidget()
        PapillonLiveActivityWidget()
    }
}

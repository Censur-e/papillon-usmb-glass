import Foundation
import SwiftUI

struct WidgetCourse: Identifiable {
    let id: String
    let title: String
    let code: String
    let courseType: String
    let start: Date
    let end: Date
    let room: String
    let teacher: String
    let emoji: String
    let color: Color
}

enum AdeScheduleFetcher {
    static let defaultAdeURL = "https://ade-usmb-ro.grenet.fr/jsp/custom/modules/plannings/direct_cal.jsp?data=b5cfb898a9c27be94975c12c6eb30e9233bdfae22c1b52e2cd88eb944acf5364c69e3e5921f4a6ebe36e93ea9658a08f,1&resources=3749&projectId=1&calType=ical&lastDate=2042-08-14"
    private static let cacheKey = "usmb_ade_ics_cache_v1"

    static var activeAdeURL: String {
        if let shared = UserDefaults(suiteName: "group.fr.usmb.papillonglass")?.string(forKey: "ade_url"),
           !shared.isEmpty {
            return shared
        }
        return defaultAdeURL
    }

    static func fetchCourses() async -> [WidgetCourse] {
        if let url = URL(string: activeAdeURL) {
            do {
                var request = URLRequest(url: url)
                request.timeoutInterval = 10
                request.cachePolicy = .reloadIgnoringLocalCacheData
                let (data, response) = try await URLSession.shared.data(for: request)
                if let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode),
                   let raw = String(data: data, encoding: .utf8), raw.contains("BEGIN:VCALENDAR") {
                    UserDefaults.standard.set(raw, forKey: cacheKey)
                    return parseICS(raw)
                }
            } catch {
                // Fall back to cached ICS when offline
            }
        }
        if let cached = UserDefaults.standard.string(forKey: cacheKey) {
            return parseICS(cached)
        }
        return []
    }

    static func parseICS(_ raw: String) -> [WidgetCourse] {
        let normalized = raw.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        var unfolded: [String] = []
        for line in normalized.components(separatedBy: "\n") {
            if (line.hasPrefix(" ") || line.hasPrefix("\t")), !unfolded.isEmpty {
                unfolded[unfolded.count - 1] += String(line.dropFirst())
            } else {
                unfolded.append(line)
            }
        }

        var courses: [WidgetCourse] = []
        var inEvent = false
        var fields: [String: String] = [:]

        for line in unfolded {
            if line == "BEGIN:VEVENT" {
                inEvent = true
                fields = [:]
                continue
            }
            if line == "END:VEVENT" {
                inEvent = false
                if let start = parseDate(fields["DTSTART"] ?? ""),
                   let end = parseDate(fields["DTEND"] ?? "") {
                    let summary = unescape(fields["SUMMARY"] ?? "Cours")
                    let location = unescape(fields["LOCATION"] ?? "")
                    let desc = unescape(fields["DESCRIPTION"] ?? "")
                    let uid = fields["UID"] ?? "\(start.timeIntervalSince1970)-\(summary)"
                    courses.append(buildCourse(uid: uid, summary: summary, location: location, desc: desc, start: start, end: end))
                }
                continue
            }
            guard inEvent, let colon = line.firstIndex(of: ":") else { continue }
            let keyPart = String(line[..<colon])
            let key = keyPart.components(separatedBy: ";").first?.uppercased() ?? keyPart.uppercased()
            let val = String(line[line.index(after: colon)...])
            fields[key] = val
        }

        return courses.sorted { $0.start < $1.start }
    }

    private static func buildCourse(uid: String, summary: String, location: String, desc: String, start: Date, end: Date) -> WidgetCourse {
        let lines = desc.components(separatedBy: "\n").map { $0.trimmingCharacters(in: .whitespaces) }
        let firstLine = lines.first ?? ""

        // Extract title
        var title = firstLine
            .replacingOccurrences(of: #"\s*\((CM|TD|TP|EXAM)\)\s*$"#, with: "", options: .regularExpression)
            .replacingOccurrences(of: #"^[A-Z]{2,5}\s*\d{2,4}[A-Z]?\s*"#, with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespaces)
        if title.isEmpty {
            title = summary.replacingOccurrences(of: #"_[A-Z0-9]+"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespaces)
        }
        if title.isEmpty { title = summary }

        // Extract code
        let code = firstLine.components(separatedBy: .whitespaces).first(where: { !$0.isEmpty }) ?? summary.components(separatedBy: "_").first ?? "COURS"

        // Extract type
        let combined = (summary + " " + firstLine).uppercased()
        let cType: String
        if combined.contains("EXAM") || combined.contains("PARTIEL") { cType = "EXAM" }
        else if combined.contains("(TP)") || combined.contains("TP") { cType = "TP" }
        else if combined.contains("(TD)") || combined.contains("TD") { cType = "TD" }
        else if combined.contains("(CM)") || combined.contains("CM") { cType = "CM" }
        else { cType = "COURS" }

        // Extract clean first room
        let firstRoomRaw = location.components(separatedBy: ",").first?.trimmingCharacters(in: .whitespaces) ?? ""
        let room = firstRoomRaw.replacingOccurrences(of: #"\s*\([^)]+\)\s*$"#, with: "", options: .regularExpression)

        // Extract first teacher
        var teacher = ""
        for i in 1..<lines.count {
            let l = lines[i]
            if l.isEmpty { continue }
            if l.hasPrefix("(Exporté le:") || l.hasPrefix("(Exported") { break }
            if !l.contains("_") && !l.hasPrefix("RT") {
                teacher = l
                break
            }
        }

        return WidgetCourse(
            id: "\(uid)-\(Int(start.timeIntervalSince1970))",
            title: title,
            code: code,
            courseType: cType,
            start: start,
            end: end,
            room: room.isEmpty ? "ADE" : room,
            teacher: teacher,
            emoji: emojiFor(title + " " + summary),
            color: colorFor(code)
        )
    }

    private static func emojiFor(_ text: String) -> String {
        let t = text.lowercased()
        if t.contains("math") || t.contains("algèbre") { return "📐" }
        if t.contains("réseau") || t.contains("internet") || t.contains("telecom") || t.contains("télécom") { return "🌐" }
        if t.contains("donnée") || t.contains("python") || t.contains("dev") || t.contains("info") || t.contains("web") { return "💻" }
        if t.contains("physique") || t.contains("signal") || t.contains("électro") { return "⚡" }
        if t.contains("anglais") || t.contains("ppp") || t.contains("comm") { return "🗣️" }
        if t.contains("sae") || t.contains("projet") { return "🧩" }
        if t.contains("exam") { return "📝" }
        return "📘"
    }

    private static func colorFor(_ code: String) -> Color {
        let palette: [Color] = [
            Color(red: 0.78, green: 0.48, blue: 0.07), // Amber
            Color(red: 0.11, green: 0.55, blue: 0.58), // Teal
            Color(red: 0.75, green: 0.21, blue: 0.14), // Coral
            Color(red: 0.08, green: 0.50, blue: 0.35), // Emerald
            Color(red: 0.11, green: 0.44, blue: 0.85), // Blue
            Color(red: 0.55, green: 0.24, blue: 0.79), // Plum
        ]
        var hash: UInt32 = 0
        for scalar in code.uppercased().unicodeScalars {
            hash = hash &* 31 &+ scalar.value
        }
        return palette[Int(hash) % palette.count]
    }

    private static func unescape(_ s: String) -> String {
        s.replacingOccurrences(of: "\\n", with: "\n")
            .replacingOccurrences(of: "\\,", with: ",")
            .replacingOccurrences(of: "\\;", with: ";")
            .replacingOccurrences(of: "\\\\", with: "\\")
    }

    private static func parseDate(_ value: String) -> Date? {
        let v = value.trimmingCharacters(in: .whitespaces)
        let fmtUTC = DateFormatter()
        fmtUTC.locale = Locale(identifier: "en_US_POSIX")
        fmtUTC.timeZone = TimeZone(secondsFromGMT: 0)
        fmtUTC.dateFormat = "yyyyMMdd'T'HHmmss'Z'"
        if let d = fmtUTC.date(from: v) { return d }

        let fmtLocal = DateFormatter()
        fmtLocal.locale = Locale(identifier: "en_US_POSIX")
        fmtLocal.timeZone = TimeZone(identifier: "Europe/Paris")
        fmtLocal.dateFormat = "yyyyMMdd'T'HHmmss"
        return fmtLocal.date(from: v)
    }
}

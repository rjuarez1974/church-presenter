import { describe, expect, it } from "vitest"
import { dropFilePath, findNewFiles } from "./dropFolderRules"

const now = 10_000_000
const file = (name: string, modified = now - 600_000) => ({ name, path: "/drop/" + name, modified })
const names = (list: { name: string }[]) => list.map((a) => a.name)

describe("findNewFiles", () => {
    it("offers only settled project files", () => {
        const files = [file("Sunday.project"), file("notes.txt"), file("Writing.project", now - 1000)]
        expect(names(findNewFiles(files, { seen: {}, sent: {} }, now))).toEqual(["Sunday.project"])
    })

    it("skips a file already answered, until it is sent again", () => {
        const memory = { seen: { "Sunday.project": now - 600_000 }, sent: {} }
        expect(findNewFiles([file("Sunday.project")], memory, now)).toEqual([])
        expect(findNewFiles([file("Sunday.project", now - 60_000)], memory, now)).toHaveLength(1)
    })

    it("does not offer a computer its own files", () => {
        const memory = { seen: {}, sent: { "Sunday.project": now - 600_000 } }
        expect(findNewFiles([file("Sunday.project")], memory, now)).toEqual([])
    })
})

describe("dropFilePath", () => {
    it("uses the folder's own separator", () => {
        expect(dropFilePath("C:\\Users\\a\\OneDrive\\Drop\\", "A.project")).toBe("C:\\Users\\a\\OneDrive\\Drop\\A.project")
        expect(dropFilePath("/Users/a/Dropbox/Drop", "A.project")).toBe("/Users/a/Dropbox/Drop/A.project")
    })
})

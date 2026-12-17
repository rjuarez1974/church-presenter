import { createHash } from "crypto"
import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ show: vi.fn(), open: vi.fn(), quit: vi.fn(), fetch: vi.fn() }))
vi.mock("electron", () => ({
    app: { getVersion: () => "1.2.0", getPath: () => "", quit: h.quit },
    net: { fetch: h.fetch },
    dialog: { showMessageBox: h.show },
    shell: { openExternal: h.open, openPath: vi.fn() }
}))

import { checkForUpdate, downloadInstaller, isNewer } from "./updates"

const window = { isDestroyed: () => false, setProgressBar: () => {} } as any
const answer = (body: any, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => body, arrayBuffer: async () => body })
const reply = (body: any, ok = true) => h.fetch.mockReset().mockResolvedValue(answer(body, ok))

describe("update check", () => {
    beforeEach(() => {
        h.show.mockReset()
        h.open.mockReset()
    })
    afterEach(() => {
        h.fetch.mockReset()
    })

    const release = { tag_name: "v1.3.0", assets: [{ name: "a.exe", size: 1, browser_download_url: "https://github.com/rjuarez1974/church-presenter/releases/download/v1.3.0/a.exe" }] }
    async function onWindows(run: () => Promise<void>) {
        const platform = process.platform
        Object.defineProperty(process, "platform", { value: "win32" })
        try {
            await run()
        } finally {
            Object.defineProperty(process, "platform", { value: platform })
        }
    }

    it("tries the download a second time", async () => {
        h.fetch.mockResolvedValueOnce(answer(release)).mockRejectedValueOnce(new Error("fetch failed")).mockResolvedValueOnce(answer(Buffer.from("x")))
        h.show.mockResolvedValueOnce({ response: 0 }).mockResolvedValue({ response: 1 })
        const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => {})
        await onWindows(() => checkForUpdate(window, 0))
        write.mockRestore()
        expect(h.fetch).toHaveBeenCalledTimes(3)
        expect(h.show.mock.calls[1][1].message).toBe("The update is ready.")
    })

    it("offers the download page when it can't download", async () => {
        h.fetch.mockResolvedValueOnce(answer(release)).mockRejectedValue(new Error("fetch failed"))
        h.show.mockResolvedValue({ response: 0 })
        await onWindows(() => checkForUpdate(window, 0))
        expect(h.show.mock.calls[1][1].message).toBe("The update didn't finish.")
        expect(h.open).toHaveBeenCalledWith("https://github.com/rjuarez1974/church-presenter/releases/latest")
    })

    it("compares version numbers", () => {
        expect(isNewer("v1.3.0", "1.2.0")).toBe(true)
        expect(isNewer("v1.10", "1.9.0")).toBe(true)
        expect(isNewer("v1.2.0", "1.2.0")).toBe(false)
        expect(isNewer("v1.1.0", "1.2.0")).toBe(false)
        expect(isNewer("nightly", "1.2.0")).toBe(false)
    })

    it("says nothing while the project is private, offline or up to date", async () => {
        reply({ message: "Not Found" }, false)
        await checkForUpdate(window)
        h.fetch.mockReset().mockRejectedValue(new Error("offline"))
        await checkForUpdate(window)
        reply({ tag_name: "v1.2.0" })
        await checkForUpdate(window)
        expect(h.show).not.toHaveBeenCalled()
    })

    it("asks before doing anything", async () => {
        reply({ tag_name: "v1.3.0", assets: [] })
        h.show.mockResolvedValue({ response: 1 })
        await checkForUpdate(window)
        expect(h.show).toHaveBeenCalledTimes(1)
        expect(h.open).not.toHaveBeenCalled()
    })

    it("only keeps a download that is whole, unchanged and from this project", async () => {
        const data = Buffer.from("installer")
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "update-test-"))
        const asset = { name: "a.exe", size: data.length, digest: `sha256:${createHash("sha256").update(data).digest("hex")}`, browser_download_url: "https://github.com/rjuarez1974/church-presenter/releases/download/v1.3.0/a.exe" }
        reply(data)

        expect(fs.readFileSync(await downloadInstaller(asset, folder), "utf8")).toBe("installer")
        await expect(downloadInstaller({ ...asset, size: 1 }, folder)).rejects.toThrow("incomplete")
        await expect(downloadInstaller({ ...asset, digest: "sha256:00" }, folder)).rejects.toThrow("damaged")
        await expect(downloadInstaller({ ...asset, browser_download_url: "https://example.com/a.exe" }, folder)).rejects.toThrow("Unexpected")

        fs.rmSync(folder, { recursive: true, force: true })
    })
})

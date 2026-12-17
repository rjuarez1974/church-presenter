// Looks for a newer release on this project's own GitHub each time the program opens.
// While the project is private GitHub answers "not found", and nothing happens.
import { createHash } from "crypto"
import { app, dialog, net, shell, type BrowserWindow, type MessageBoxOptions } from "electron"
import fs from "fs"
import path from "path"

const REPO = "rjuarez1974/church-presenter"
const LATEST_URL = `https://api.github.com/repos/${REPO}/releases/latest`
const DOWNLOAD_URL = `https://github.com/${REPO}/releases/download/`

export function isNewer(tag: string, current: string) {
    const parse = (version: string) => /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(version)?.slice(1).map((a) => Number(a || 0))
    const found = parse(tag)
    const own = parse(current)
    if (!found || !own) return false

    const difference = found.map((a, i) => a - own[i]).find((a) => a !== 0)
    return !!difference && difference > 0
}

async function getNewRelease() {
    try {
        const response = await net.fetch(LATEST_URL, { headers: { accept: "application/vnd.github+json", "user-agent": "update-check" }, signal: AbortSignal.timeout(10000) })
        if (!response.ok) return null

        const release: any = await response.json()
        return isNewer(release?.tag_name || "", app.getVersion()) ? release : null
    } catch {
        // no internet
        return null
    }
}

export async function downloadInstaller(asset: any, folder: string) {
    if (!asset.browser_download_url.startsWith(DOWNLOAD_URL)) throw new Error("Unexpected download address")

    // net.fetch connects like the browser does (system proxy and certificates), Node's own fetch gets blocked on some networks
    const response = await net.fetch(asset.browser_download_url)
    if (!response.ok) throw new Error(`Download failed (${response.status})`)
    const data = Buffer.from(await response.arrayBuffer())

    // make sure it arrived whole and unchanged
    if (data.length !== asset.size) throw new Error("The download was incomplete")
    if (asset.digest && asset.digest !== `sha256:${createHash("sha256").update(data).digest("hex")}`) throw new Error("The download was damaged")

    const file = path.join(folder, path.basename(asset.name))
    fs.writeFileSync(file, data)
    return file
}

// a dropped connection often works the second time
async function downloadWithRetry(asset: any, folder: string, wait: number) {
    try {
        return await downloadInstaller(asset, folder)
    } catch (err) {
        console.error("Update download failed, trying again:", err)
        await new Promise((resolve) => setTimeout(resolve, wait))
        return await downloadInstaller(asset, folder)
    }
}

export async function checkForUpdate(window: BrowserWindow, retryWait = 3000) {
    const release = await getNewRelease()
    if (!release || window.isDestroyed()) return

    const version = release.tag_name.replace(/^v/, "").replace(/\.0$/, "")
    const installer = process.platform === "win32" ? release.assets?.find((a: any) => a.name?.endsWith(".exe")) : null

    // "Not now" is what Enter and Escape choose, so nothing starts by accident during a service
    const ask = async (options: MessageBoxOptions, yes: string) => (await dialog.showMessageBox(window, { type: "info", ...options, buttons: [yes, "Not now"], defaultId: 1, cancelId: 1 })).response === 0

    const message = `Church Presenter ${version} is available.`
    if (!installer) {
        if (await ask({ message }, "Open download page")) shell.openExternal(`https://github.com/${REPO}/releases/latest`)
        return
    }

    if (!(await ask({ message, detail: "Download it now? You can keep working while it downloads." }, "Download"))) return

    try {
        window.setProgressBar(2)
        const file = await downloadWithRetry(installer, app.getPath("temp"), retryWait)
        window.setProgressBar(-1)

        if (!(await ask({ message: "The update is ready.", detail: "Church Presenter will close while it installs." }, "Install now"))) return

        const failed = await shell.openPath(file)
        if (failed) throw new Error(failed)
        // closes the normal way, so unsaved work is asked about first
        app.quit()
    } catch (err: any) {
        console.error("Update failed:", err)
        if (window.isDestroyed()) return
        window.setProgressBar(-1)
        const detail = [err?.message, "You can download it in your web browser instead."].filter(Boolean).join("\n\n")
        if (await ask({ type: "warning", message: "The update didn't finish.", detail }, "Open download page")) shell.openExternal(`https://github.com/${REPO}/releases/latest`)
    }
}

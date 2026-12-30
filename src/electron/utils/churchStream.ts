// Sends what is on the projector to the church's own streaming server.
export interface ChurchStreamMessage {
    url: string
    key: string
    outputId?: string
    /** send again even when the picture has not changed, for a server that restarted */
    force?: boolean
    view: { type: string; [key: string]: unknown }
}

let lastPicture = ""
let queue: Promise<unknown> = Promise.resolve()

/** one at a time, so an older slide can never arrive after a newer one */
export function sendChurchStream(data: ChurchStreamMessage) {
    // the picture is taken now, not when its turn comes: by then the screen may show something private
    const picture = data.view.type === "slide" ? takePicture(data.outputId || "") : Promise.resolve(null)
    picture.catch(() => null)
    const result = queue.then(() => send(data, picture))
    queue = result.catch(() => null)
    return result
}

async function takePicture(outputId: string) {
    // loaded when needed: a top-level import changes the start-up load order and stops the app opening
    const { OutputHelper } = await import("../output/OutputHelper")
    const window = OutputHelper.getOutput(outputId)?.window
    if (!window || window.isDestroyed()) throw new Error("Turn the Projector on")

    let image = await window.webContents.capturePage()
    if (image.isEmpty()) throw new Error("Could not take a picture of the projector")
    if (image.getSize().width > 1280) image = image.resize({ width: 1280 })
    return image.toJPEG(80).toString("base64")
}

function isSafeAddress(address: string) {
    try {
        const url = new URL(address)
        return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    } catch {
        return false
    }
}

async function send({ url, key, force, view }: ChurchStreamMessage, pending: Promise<string | null>): Promise<{ ok: boolean; error?: string }> {
    if (!isSafeAddress(url)) return { ok: false, error: "The address must start with https://" }

    try {
        const body: { [key: string]: unknown } = { ...view }
        delete body.key

        if (view.type === "slide") {
            let picture: string | null = null
            try {
                picture = await pending
            } catch (err) {
                return { ok: false, error: (err as Error).message }
            }
            if (picture === lastPicture && !force) return { ok: true }
            body.image = picture
        }

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
            body: JSON.stringify(body),
            redirect: "error",
            signal: AbortSignal.timeout(8000)
        })
        if (!response.ok) {
            const reason = ((await response.json().catch(() => null)) as { error?: string } | null)?.error
            return { ok: false, error: reason || (response.status === 401 || response.status === 403 ? "The server refused the key" : `The server answered ${response.status}`) }
        }

        lastPicture = view.type === "slide" ? (body.image as string) : ""
        return { ok: true }
    } catch (err) {
        console.error("Church stream:", err)
        return { ok: false, error: "Could not reach the server" }
    }
}

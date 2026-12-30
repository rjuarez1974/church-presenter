// What online listeners should be seeing, worked out from what is on the projector.
import { videoExtensions } from "../values/extensions"

export type ChurchStreamView =
    | { type: "video"; name: string; time: number; paused: boolean; duration: number; loop: boolean }
    | { type: "slide"; key: string }
    | { type: "hidden" }
    | { type: "clear" }

/** prayer slides hold names and who is in hospital, so they stay inside the church */
export function isPrayerShow(show: any) {
    return Object.values<any>(show?.slides || {}).some((slide) => slide?.items?.some((item: any) => !!item?.prayer))
}

export function getStreamView(outputId: string, out: any, videos: { [key: string]: any }, show: any, now = Date.now()): ChurchStreamView {
    if (out?.slide && isPrayerShow(show)) return { type: "hidden" }

    const background = out?.background
    const path: string = background?.path || background?.id || ""
    const isVideo = background?.type === "video" || videoExtensions.includes(path.split(".").pop()?.toLowerCase() || "")

    // a video with words over it (a moving song background) is sent as pictures of the slide
    if (path && isVideo && !out?.slide) {
        const state = videos[`${path}_${outputId}`]
        const elapsed = state && !state.paused && state.at ? Math.max(0, now - state.at) / 1000 : 0
        const duration = state?.duration || 0
        let time = (state?.currentTime || 0) + elapsed
        if (duration) time = Math.min(time, duration)
        // only the file name, never where it sits on the church computer
        const name = path.split(/[\\/]/).pop() || ""
        return { type: "video", name, time: Math.round(time * 10) / 10, paused: !!state?.paused, duration, loop: !!state?.loop }
    }

    if (!out?.slide && !path && !out?.overlays?.length) return { type: "clear" }

    return { type: "slide", key: JSON.stringify([out?.slide?.id, out?.slide?.layout, out?.slide?.index, out?.slide?.line, out?.slide?.itemClickReveal, path, out?.overlays]) }
}

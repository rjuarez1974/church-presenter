// the two screens the church switches on and off: the projector and the singers' screen (a stage output)

export type Screen = { key: "projector" | "singers"; name: string; ids: string[]; on: boolean }

export function getScreens(outputs: { [id: string]: any }, outputState: { id: string; active: boolean | "invisible" }[]): Screen[] {
    return (["projector", "singers"] as const).map((key) => {
        const ids = Object.entries(outputs || {})
            .filter(([_id, a]) => a.enabled && !a.invisible && !!a.stageOutput === (key === "singers"))
            .map(([id]) => id)
        const name = key === "projector" ? "Projector" : "Singers"
        return { key, name, ids, on: outputState.some((a) => ids.includes(a.id) && a.active === true) }
    })
}

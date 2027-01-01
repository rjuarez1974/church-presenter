// The built-in two-language scripture layout shows each Bible's own book, chapter and
// verse in its own section (e.g. "John 3:16" above the English, "Juan 3:16" above the
// Spanish) instead of one shared reference at the bottom.
//
// Computers that already have the layout saved are updated in place, so colors, fonts
// and positions someone has changed are kept. It runs once: after that the layout is
// the church's to edit.

const REFERENCE_STYLE = "font-size: 45px;color: rgb(255 255 255 / 0.8);"

/** Returns the updated layout, or null if there is nothing to change. */
export function addOwnReferences(template: any): any | null {
    if (!template?.items || template.settings?.ownReferences) return null

    const has = (item: any, value: string) => !!item.lines?.some((line: any) => line.text?.some((text: any) => text.value?.includes(value)))
    const items = template.items
    // only the layout as built: two verse boxes, and no per-language reference anywhere
    if (![1, 2].every((n) => items.some((item: any) => has(item, `{scripture${n}_text}`)))) return null
    if (items.some((item: any) => has(item, "{scripture1_reference}") || has(item, "{scripture2_reference}"))) return null

    const updated = JSON.parse(JSON.stringify(template))
    updated.items.forEach((item: any) => {
        const number = [1, 2].find((n) => has(item, `{scripture${n}_text}`))
        if (number) {
            item.lines.unshift({ align: "text-align: left;", text: [{ value: `{scripture${number}_reference}`, style: REFERENCE_STYLE }] })
        } else if (item.lines) {
            // the shared reference would now be a repeat; version names stay
            item.lines = item.lines.filter((line: any) => !line.text?.some((text: any) => text.value?.includes("{scripture_reference}")))
        }
    })
    updated.settings = { ...updated.settings, ownReferences: true }
    return updated
}

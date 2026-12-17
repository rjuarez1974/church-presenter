// fonts packed inside a .pptx are stored as "font11.fntdata" etc.
// the real family name is in presentation.xml (p:embeddedFontLst), linked to the file through the relationships

type XmlNode = { [key: string]: any }

export function getEmbeddedFonts(content: { [key: string]: any }, contentPaths: Record<string, string>) {
    const fonts: { name: string; path: string }[] = []

    const targets: { [id: string]: string } = {}
    findAll(content["ppt/_rels/presentation.xml.rels"], "Relationship").forEach((node) => {
        const { Id, Target } = node[":@"] || {}
        if (Id && Target) targets[Id] = "ppt/" + String(Target).replace(/^\/?(ppt\/)?/, "")
    })

    findAll(content["ppt/presentation.xml"], "p:embeddedFont").forEach((font) => {
        const children: XmlNode[] = font["p:embeddedFont"] || []
        const name = children.find((n) => "p:font" in n)?.[":@"]?.typeface
        if (!name) return

        for (const variant of ["p:regular", "p:bold", "p:italic", "p:boldItalic"]) {
            const id = children.find((n) => variant in n)?.[":@"]?.["r:id"]
            const path = contentPaths[targets[id]]
            if (path) fonts.push({ name: String(name), path })
        }
    })

    return fonts
}

function findAll(nodes: any, tag: string): XmlNode[] {
    if (!Array.isArray(nodes)) return []

    const found: XmlNode[] = []
    nodes.forEach((node: XmlNode) => {
        Object.keys(node || {}).forEach((key) => {
            if (key === ":@") return
            if (key === tag) found.push(node)
            else found.push(...findAll(node[key], tag))
        })
    })
    return found
}

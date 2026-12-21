// Reads a SongShow Plus slideshow (.sspss) from disk for the importer: pictures stored inside it are saved as files,
// and pictures it only names are looked for next to it (on the PC that made it they sit in SongShow Plus's Images folder).
import path from "path"
import type { SspssShow } from "../../types/Sspss"
import { doesPathExist, getDataFolderPath, readFileBufferAsync, writeFile } from "../utils/files"
import { describeSspss, findNamedPicture, parseSspss, type SspssImage } from "./sspss"

const safeName = (name: string) => name.replace(/[^\w .()-]+/g, "_").trim() || "slideshow"

export async function readSspss(filePath: string) {
    const extension = path.extname(filePath)
    const fileName = path.basename(filePath, extension)
    const fileFolder = path.dirname(filePath)

    const parsed = parseSspss(await readFileBufferAsync(filePath))

    const imagesFolder = getDataFolderPath("imports", "SongShow Plus")
    const missing: string[] = []
    const saved = parsed.slides.map((slide, index) => {
        const image: SspssImage | null = slide.image
        if (!image) return undefined

        if (image.embedded) {
            if (!image.embedded.bytes.length) return undefined
            const target = path.join(imagesFolder, `${safeName(fileName)} ${index + 1}.${image.embedded.extension}`)
            writeFile(target, image.embedded.bytes)
            return target
        }

        const found = findNamedPicture(image.path || "", fileFolder, doesPathExist)
        if (found) return found
        missing.push(path.basename((image.path || "").replace(/\\/g, "/")))
        return undefined
    })

    const show: SspssShow = describeSspss(parsed, saved, [...new Set(missing)])
    return { content: JSON.stringify(show), path: filePath, name: fileName, extension: extension.slice(1) }
}

// What the main process hands the app after reading a SongShow Plus slideshow (.sspss)
export interface SspssRun {
    text: string
    bold?: boolean
    italic?: boolean
    underline?: boolean
    color?: string // #rrggbb
    font?: string
}

export interface SspssLine {
    align: "left" | "center" | "right" | ""
    runs: SspssRun[]
}

export interface SspssSlide {
    name: string
    /** a picture file on this computer, when one could be found or was inside the file */
    image?: string
    lines: SspssLine[]
}

export interface SspssShow {
    name: string
    slides: SspssSlide[]
    /** picture names the file points at that weren't inside it and couldn't be found */
    missing: string[]
}

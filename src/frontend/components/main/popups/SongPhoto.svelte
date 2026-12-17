<script lang="ts">
    import { getDocument, GlobalWorkerOptions } from "pdfjs-dist"
    import { Main } from "../../../../types/IPC/Main"
    import { convertText } from "../../../converters/txt"
    import { requestMain } from "../../../IPC/main"
    import { activePopup, categories, drawerTabsData } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { refreshClaudeStatus } from "../../../utils/claude"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import Loader from "../Loader.svelte"

    GlobalWorkerOptions.workerSrc = "./assets/pdf.worker.min.mjs"
    const MAX_PDF_PAGES = 12

    let photos: { name: string; url: string }[] = []
    let preparing = false
    let loading = false
    let error = ""
    let notes: string[] = []
    let review = false
    let title = ""
    let author = ""
    let words = ""
    let input: HTMLInputElement

    $: categoryList = Object.entries($categories)
        .filter(([_, a]) => !a.isArchive)
        .map(([id, a]) => ({ id, name: translateText(a.name) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    // the category that's open in the drawer, otherwise Songs
    const openCategory = $drawerTabsData.shows?.activeSubTab || ""
    let category = $categories[openCategory] && !$categories[openCategory].isArchive ? openCategory : $categories.song ? "song" : ""

    function toBase64(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result).split(",")[1] || "")
            reader.onerror = () => reject(reader.error)
            reader.readAsDataURL(blob)
        })
    }

    async function toJpeg(file: File) {
        let source: Blob = file
        if (/\.hei[cf]$/i.test(file.name)) {
            const converted = await requestMain(Main.CONVERT_HEIC, { data: await toBase64(file) })
            if (!converted?.data) throw new Error()
            source = new Blob([Uint8Array.from(atob(converted.data), (a) => a.charCodeAt(0))], { type: "image/jpeg" })
        }

        // smaller uploads, and phone photos come out the right way up
        const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" })
        const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(bitmap.width * scale)
        canvas.height = Math.round(bitmap.height * scale)
        const context = canvas.getContext("2d")!
        context.fillStyle = "white"
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        bitmap.close()
        return canvas.toDataURL("image/jpeg", 0.85)
    }

    // a PDF is read as one picture per page
    async function pdfToJpegs(file: File) {
        const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
        try {
            const pdf = await task.promise
            if (pdf.numPages > MAX_PDF_PAGES) throw new Error(`"${file.name}" has ${pdf.numPages} pages. Use a PDF with just this song, up to ${MAX_PDF_PAGES} pages.`)

            const pages: { name: string; url: string }[] = []
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i)
                const size = page.getViewport({ scale: 1 })
                const viewport = page.getViewport({ scale: 2000 / Math.max(size.width, size.height) })
                const canvas = document.createElement("canvas")
                canvas.width = Math.round(viewport.width)
                canvas.height = Math.round(viewport.height)
                await page.render({ canvas, viewport, background: "white" }).promise
                pages.push({ name: `${file.name}, page ${i}`, url: canvas.toDataURL("image/jpeg", 0.85) })
            }
            return pages
        } finally {
            task.destroy()
        }
    }

    async function add(files: FileList | null | undefined) {
        const list = Array.from(files || [])
        if (input) input.value = ""
        error = ""
        preparing = true
        for (const file of list) {
            const isPdf = /\.pdf$/i.test(file.name)
            try {
                const added = isPdf ? await pdfToJpegs(file) : [{ name: file.name, url: await toJpeg(file) }]
                photos = [...photos, ...added]
            } catch (err: any) {
                console.error(err)
                error = isPdf && /pages/.test(err?.message || "") ? err.message : `Couldn't open "${file.name}". Use a PDF, JPG or PNG.`
            }
        }
        preparing = false
    }

    async function read() {
        loading = true
        error = ""
        const result = await requestMain(Main.CLAUDE_READ_PHOTOS, { images: photos.map((a) => a.url.split(",")[1]) })
        loading = false

        error = result ? result.error || "" : "Couldn't read the photo. Try again."
        if (error) {
            refreshClaudeStatus(true)
            return
        }
        if (!result!.sections.length) {
            error = result!.notes.join(" ") || "No song words were found in that photo."
            return
        }

        title = result!.title
        author = result!.author
        notes = result!.notes
        words = result!.sections.map((a) => `[${a.label}]\n${a.lyrics.replace(/\n\s*\n/g, "\n").trim()}`).join("\n\n")
        review = true
    }

    function save() {
        const text = words.trim() + (author.trim() ? `\n\nauthor=${author.trim()}` : "")
        convertText({ name: title.trim(), category: category || null, text, noFormatting: true })
        activePopup.set(null)
    }
</script>

<div class="main">
    {#if loading}
        <div class="center">
            <Loader />
            <p>Claude is reading the song. This can take a minute.</p>
        </div>
    {:else if review}
        <div class="columns">
            <div class="photos big">
                {#each photos as photo}
                    <img src={photo.url} alt={photo.name} />
                {/each}
            </div>
            <div class="form">
                <label>Title <input bind:value={title} placeholder="Name of the song" /></label>
                <label>Author <input bind:value={author} placeholder="Optional" /></label>
                <label>
                    Category
                    <select bind:value={category}>
                        {#each categoryList as option}
                            <option value={option.id}>{option.name}</option>
                        {/each}
                        <option value="">Unlabeled</option>
                    </select>
                </label>
                <label class="grow">Words <textarea bind:value={words} spellcheck="true" /></label>
            </div>
        </div>

        {#each notes as note}
            <p class="note">• {note}</p>
        {/each}

        <div class="buttons">
            <MaterialButton on:click={() => (review = false)}>Back</MaterialButton>
            <MaterialButton variant="contained" disabled={!title.trim() || !words.trim()} on:click={save}>
                <Icon id="check" right white />
                Add song
            </MaterialButton>
        </div>
    {:else}
        <p>Choose a PDF or a picture of the words: sheet music, a hymnal page or a screenshot. If the song is on more than one page, add the pages in order.</p>

        <input bind:this={input} type="file" accept="image/*,.heic,.heif,.pdf" multiple hidden on:change={() => add(input.files)} />

        {#if photos.length}
            <div class="photos">
                {#each photos as photo, i}
                    <div class="photo">
                        <img src={photo.url} alt={photo.name} />
                        <MaterialButton on:click={() => (photos = photos.filter((_, index) => index !== i))}>Remove</MaterialButton>
                    </div>
                {/each}
            </div>
        {/if}

        {#if error}
            <p class="error">{error}</p>
        {/if}

        <div class="buttons">
            <MaterialButton variant="outlined" disabled={preparing} on:click={() => input.click()}>
                <Icon id="image" right white />
                {photos.length ? "Add another page" : "Choose photo or PDF"}
            </MaterialButton>
            <MaterialButton variant="contained" disabled={!photos.length || preparing} on:click={read}>Read the words</MaterialButton>
        </div>
    {/if}
</div>

<style>
    .main {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: min(900px, 80vw);
    }
    p {
        white-space: normal;
    }
    .center {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 40px;
    }
    .photos {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
    }
    .photo {
        display: flex;
        flex-direction: column;
        align-items: center;
    }
    .photo img {
        height: 180px;
        max-width: 260px;
        object-fit: contain;
    }
    .columns {
        display: flex;
        gap: 15px;
        height: 55vh;
    }
    .big {
        flex: 1;
        flex-direction: column;
        flex-wrap: nowrap;
        overflow-y: auto;
    }
    .big img {
        width: 100%;
    }
    .form {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        opacity: 0.9;
    }
    .grow {
        flex: 1;
    }
    input:not([hidden]),
    select,
    textarea {
        background-color: var(--primary-darker);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        padding: 8px;
        font: inherit;
    }
    textarea {
        flex: 1;
        resize: none;
        line-height: 1.4;
    }
    .buttons {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
    }
    .note {
        opacity: 0.75;
        font-size: 0.9em;
    }
    .error {
        color: #ff8080;
    }
</style>

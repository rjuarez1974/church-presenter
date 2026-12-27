<script lang="ts">
    import { getDocument, GlobalWorkerOptions } from "pdfjs-dist"
    import { onDestroy } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { convertText } from "../../../converters/txt"
    import { setTempShows } from "../../../converters/importHelpers"
    import { decodeText, splitIntoPages } from "../../../converters/textPages"
    import { requestMain } from "../../../IPC/main"
    import { activePopup, categories, drawerTabsData, shows } from "../../../stores"
    import { refreshClaudeStatus } from "../../../utils/claude"
    import { translateText } from "../../../utils/language"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import Loader from "../Loader.svelte"

    GlobalWorkerOptions.workerSrc = "./assets/pdf.worker.min.mjs"

    const BATCH = 10
    const SAVE_KEY = "songbookProgress"

    type Found = { id: number; title: string; author: string; page: number; words: string; notes: string[]; include: boolean; duplicate: boolean }

    let pdf: any = null
    let textPages: string[] | null = null // set for a text file instead of a PDF
    let fileName = ""
    let numPages = 0
    let next = 1 // the next page to send
    let found: Found[] = []
    let phase: "pick" | "ready" | "running" | "review" = "pick"
    let error = ""
    let status = ""
    let stopRequested = false
    let preparing = false
    let resumed = false
    let onlyCheck = false
    let open = -1
    let nextId = 1
    let input: HTMLInputElement

    $: categoryList = Object.entries($categories)
        .filter(([_, a]) => !a.isArchive)
        .map(([id, a]) => ({ id, name: translateText(a.name) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    const openCategory = $drawerTabsData.shows?.activeSubTab || ""
    let category = $categories[openCategory] && !$categories[openCategory].isArchive ? openCategory : $categories.song ? "song" : ""

    // about $0.012 to $0.022 a page with the model that reads photos
    $: pagesLeft = Math.max(0, numPages - next + 1)
    $: costLow = pagesLeft * (textPages ? 0.01 : 0.012)
    $: costHigh = pagesLeft * (textPages ? 0.025 : 0.022)
    const money = (amount: number) => (amount < 10 ? amount.toFixed(2) : String(Math.round(amount)))
    $: shown = found.map((song, index) => ({ song, index })).filter(({ song }) => !onlyCheck || song.notes.length || song.duplicate)
    $: chosen = found.filter((a) => a.include && a.title.trim() && a.words.trim()).length

    const existingNames = () => new Set(Object.values($shows).map((a: any) => String(a?.name || "").trim().toLowerCase()))

    function loadSaved() {
        try {
            const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null")
            return saved?.name === fileName && saved?.numPages === numPages ? saved : null
        } catch {
            return null
        }
    }

    function persist() {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({ name: fileName, numPages, next, nextId, found }))
        } catch {
            // too big to keep: the run still works, it just can't be resumed
        }
    }

    async function choose(files: FileList | null | undefined) {
        const file = files?.[0]
        if (input) input.value = ""
        if (!file) return
        error = ""
        preparing = true
        try {
            pdf?.destroy()
            pdf = null
            textPages = null
            const bytes = new Uint8Array(await file.arrayBuffer())
            if (/\.txt$/i.test(file.name)) {
                textPages = splitIntoPages(decodeText(bytes))
                if (!textPages.length) throw new Error("empty")
            } else pdf = await getDocument({ data: bytes }).promise
            fileName = file.name
            numPages = textPages ? textPages.length : pdf.numPages
            next = 1
            found = []
            nextId = 1
            resumed = false

            const saved = loadSaved()
            if (saved && saved.next > 1) {
                next = saved.next
                found = saved.found
                nextId = saved.nextId
                resumed = true
            }
            phase = "ready"
        } catch (err) {
            console.error(err)
            error = `Couldn't open "${file.name}". Use a PDF or a .txt file with words in it.`
        }
        preparing = false
    }

    async function renderPage(number: number) {
        if (textPages) return textPages[number - 1]

        const page = await pdf.getPage(number)
        const size = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: 1568 / Math.max(size.width, size.height) })
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(viewport.width)
        canvas.height = Math.round(viewport.height)
        await page.render({ canvas, viewport, background: "white" }).promise
        const url = canvas.toDataURL("image/jpeg", 0.85)
        canvas.width = canvas.height = 0
        return url.split(",")[1]
    }

    const toWords = (sections: { label: string; lyrics: string }[]) => sections.map((a) => `[${a.label}]\n${a.lyrics.replace(/\n\s*\n/g, "\n").trim()}`).join("\n\n")

    async function readBatch(pages: string[]) {
        const request = textPages ? { texts: pages } : { images: pages }
        let result = await requestMain(Main.CLAUDE_READ_SONGBOOK, request)
        if (!result || result.error) {
            // one more try, a dropped connection is the usual cause
            await new Promise((resolve) => setTimeout(resolve, 3000))
            result = await requestMain(Main.CLAUDE_READ_SONGBOOK, request)
        }
        return result
    }

    async function run() {
        phase = "running"
        stopRequested = false
        error = ""
        const names = existingNames()

        while (next <= numPages && !stopRequested) {
            const end = Math.min(numPages, next + BATCH - 1)
            status = `Reading pages ${next} to ${end} of ${numPages}`

            const images: string[] = []
            for (let page = next; page <= end; page++) images.push(await renderPage(page))
            if (stopRequested) break

            const result = await readBatch(images)
            if (!result || result.error) {
                error = `${result?.error || "Couldn't read these pages."} Nothing was lost: you can try again from page ${next}.`
                refreshClaudeStatus(true)
                break
            }

            let songs = result.songs
            let advanceTo = end + 1
            // the last song runs past this batch: read it again, whole, at the start of the next one
            if (end < numPages && !result.lastSongComplete && songs.length && songs[songs.length - 1].startPage > 1) {
                advanceTo = next + songs[songs.length - 1].startPage - 1
                songs = songs.slice(0, -1)
            } else if (end < numPages && !result.lastSongComplete && songs.length) {
                songs[songs.length - 1].notes = [...songs[songs.length - 1].notes, "May be cut off at the end: it ran past the pages that were read."]
            }

            // a page read a second time can give back a song that is already listed
            const listed = new Set(found.map((a) => `${a.page}|${a.title.toLowerCase()}`))
            const fresh = songs.filter((song) => !listed.has(`${next + song.startPage - 1}|${song.title.trim().toLowerCase()}`))

            found = [
                ...found,
                ...fresh.map((song) => {
                    const duplicate = names.has(song.title.trim().toLowerCase())
                    return { id: nextId++, title: song.title.trim(), author: song.author.trim(), page: next + song.startPage - 1, words: toWords(song.sections), notes: song.notes, include: !duplicate, duplicate }
                })
            ]
            next = advanceTo
            persist()
        }

        phase = "review"
        status = ""
    }

    function stop() {
        stopRequested = true
        status = "Finishing this batch..."
    }

    function save() {
        const temp: { id: string; show: any }[] = []
        activePopup.set("alert")
        setTimeout(() => {
            found
                .filter((a) => a.include && a.title.trim() && a.words.trim())
                .forEach((song) => {
                    const text = song.words.trim() + (song.author.trim() ? `\n\nauthor=${song.author.trim()}` : "")
                    temp.push(convertText({ name: song.title.trim(), category: category || null, text, noFormatting: true, returnData: true }))
                })
            try {
                localStorage.removeItem(SAVE_KEY)
            } catch {}
            setTempShows(temp)
        }, 50)
    }

    function setAll(include: boolean) {
        found = found.map((a) => ({ ...a, include }))
    }

    onDestroy(() => {
        stopRequested = true
        pdf?.destroy()
    })
</script>

<div class="main">
    {#if phase === "pick"}
        <p>Choose a PDF or a text (.txt) file with your songs. Claude reads it {BATCH} pages at a time, finds where each song starts and ends, and types them up. You look over the list before anything is added.</p>
        <input bind:this={input} type="file" accept=".pdf,.txt" hidden on:change={() => choose(input.files)} />
        {#if error}<p class="error">{error}</p>{/if}
        <div class="buttons">
            <MaterialButton variant="contained" disabled={preparing} on:click={() => input.click()}>
                <Icon id="image" right white />
                Choose PDF or text file
            </MaterialButton>
        </div>
    {:else if phase === "ready"}
        <p><b>{fileName}</b> has {numPages} pages.</p>
        {#if resumed}<p class="note">Picked up where you left off: {found.length} songs so far, starting again at page {next}.</p>{/if}
        {#if pagesLeft}
            <p>
                Reading {pagesLeft} pages costs roughly <b>${money(costLow)} to ${money(costHigh)}</b> on your Claude account, and takes about {Math.max(1, Math.round((pagesLeft / BATCH) * 0.7))} minutes. Keep Church Presenter open while it works. You can stop at any time and keep what's done.
            </p>
        {:else}
            <p>Every page has been read.</p>
        {/if}
        {#if error}<p class="error">{error}</p>{/if}
        <div class="buttons">
            <MaterialButton on:click={() => ((phase = "pick"), (error = ""))}>Back</MaterialButton>
            {#if found.length}<MaterialButton variant="outlined" on:click={() => (phase = "review")}>Review {found.length} songs</MaterialButton>{/if}
            {#if pagesLeft}<MaterialButton variant="contained" on:click={run}>{found.length ? "Continue reading" : "Start reading"}</MaterialButton>{/if}
        </div>
    {:else if phase === "running"}
        <div class="center">
            <Loader />
            <p>{status}</p>
            <div class="bar"><div style="width: {Math.round(((next - 1) / numPages) * 100)}%" /></div>
            <p class="note">{next - 1} of {numPages} pages done, {found.length} songs found</p>
        </div>
        <div class="buttons"><MaterialButton disabled={stopRequested} on:click={stop}>Stop and review what's done</MaterialButton></div>
    {:else}
        <p>
            {found.length} songs found{next <= numPages ? `, up to page ${next - 1} of ${numPages}` : ""}. Untick any you don't want and fix titles. {found.filter((a) => a.notes.length || a.duplicate).length} to double-check.
        </p>
        {#if error}<p class="error">{error}</p>{/if}

        <div class="tools">
            <label class="inline">Category
                <select bind:value={category}>
                    {#each categoryList as option}<option value={option.id}>{option.name}</option>{/each}
                    <option value="">Unlabeled</option>
                </select>
            </label>
            <label class="inline"><input type="checkbox" bind:checked={onlyCheck} /> Only ones to check</label>
            <MaterialButton on:click={() => setAll(true)}>All</MaterialButton>
            <MaterialButton on:click={() => setAll(false)}>None</MaterialButton>
        </div>

        <div class="list">
            {#each shown as { song, index } (song.id)}
                <div class="row">
                    <div class="head">
                        <input type="checkbox" bind:checked={song.include} />
                        <input class="title" bind:value={song.title} placeholder="Title" />
                        <span class="page">p. {song.page}</span>
                        <MaterialButton on:click={() => (open = open === index ? -1 : index)}>{open === index ? "Close" : "Words"}</MaterialButton>
                    </div>
                    {#if song.duplicate}<p class="flag">Already in your library, so it's unticked.</p>{/if}
                    {#each song.notes as note}<p class="flag">• {note}</p>{/each}
                    {#if open === index}<textarea bind:value={song.words} spellcheck="true" />{/if}
                </div>
            {/each}
        </div>

        <div class="buttons">
            {#if next <= numPages}<MaterialButton variant="outlined" on:click={() => (phase = "ready")}>Keep reading ({numPages - next + 1} pages left)</MaterialButton>{/if}
            <MaterialButton variant="contained" disabled={!chosen} on:click={save}>
                <Icon id="check" right white />
                Add {chosen} songs
            </MaterialButton>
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
        padding: 30px;
    }
    .bar {
        width: 100%;
        height: 10px;
        border-radius: 5px;
        background: var(--primary-darker);
        overflow: hidden;
    }
    .bar div {
        height: 100%;
        background: var(--secondary);
        transition: width 0.4s;
    }
    .tools {
        display: flex;
        gap: 12px;
        align-items: center;
        flex-wrap: wrap;
    }
    .inline {
        display: flex;
        flex-direction: row;
        gap: 6px;
        align-items: center;
    }
    .list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 50vh;
        overflow-y: auto;
    }
    .row {
        background: var(--primary-darker);
        border-radius: 4px;
        padding: 6px 8px;
    }
    .head {
        display: flex;
        gap: 8px;
        align-items: center;
    }
    .title {
        flex: 1;
    }
    .page {
        opacity: 0.6;
        font-size: 0.85em;
    }
    .flag {
        color: #ffcf70;
        font-size: 0.85em;
        margin: 4px 0 0 26px;
    }
    input:not([hidden]):not([type="checkbox"]),
    select,
    textarea {
        background-color: var(--primary);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        padding: 6px;
        font: inherit;
    }
    textarea {
        width: 100%;
        height: 220px;
        margin-top: 6px;
        resize: vertical;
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

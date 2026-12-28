<script lang="ts">
    import { backgroundStartFolder, parentFolder, prayerSettings } from "../../../converters/prayerBackground"
    import { updatePrayerSlides, type PrayerEdit } from "../../../converters/prayerEdit"
    import { activePopup, popupData } from "../../../stores"
    import { createPrayerSlides } from "../../../converters/prayer"
    import PrayerPreview from "./PrayerPreview.svelte"
    import { DEFAULT_LOOK, MAX_PER_SLIDE, splitEvenly, type PrayerLook, type PrayerRequest } from "../../../converters/prayerText"
    import { mediaExtensions } from "../../../values/extensions"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialFilePicker from "../../inputs/MaterialFilePicker.svelte"
    import Icon from "../../helpers/Icon.svelte"

    const SAVE_KEY = "prayerSettings"

    type Row = PrayerRequest & { id: number }
    let nextId = 1
    const blank = (): Row => ({ id: nextId++, name: "", by: "", salvation: false, healing: false, hospital: false, other: "" })

    // the background and title are kept for next week
    const before = prayerSettings()

    // set when the names of slides already made are being changed
    const edit: PrayerEdit | undefined = $popupData.editPrayer

    let rows: Row[] = edit ? [...edit.requests.map((a) => ({ ...a, id: nextId++ })), blank()] : [blank(), blank(), blank(), blank(), blank()]
    let background: string = before.background || ""
    let darken: boolean = before.darken !== false
    let title: string = edit ? edit.title : (before.title ?? "Prayer Requests")
    let showName = `Prayer Requests ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
    let listElement: HTMLElement
    let look: PrayerLook = { ...DEFAULT_LOOK, ...(edit ? edit.look : before.look) }

    let backgroundFolder: string = backgroundStartFolder()

    function chooseBackground(path: string) {
        background = path
        if (path) backgroundFolder = parentFolder(path)
    }

    $: filled = rows.filter((a) => a.name.trim())
    $: pageCount = splitEvenly(filled).length

    function addRow(focusLast = false) {
        rows = [...rows, blank()]
        if (focusLast) setTimeout(() => listElement?.querySelectorAll<HTMLInputElement>(".name").item(rows.length - 1)?.focus(), 30)
    }

    function create() {
        const requests = filled.map(({ id, ...request }) => request)
        if (edit) {
            updatePrayerSlides(edit, requests, title, look)
            activePopup.set(null)
            popupData.set({})
            return
        }

        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({ background, backgroundFolder, darken, title, look }))
        } catch {}
        createPrayerSlides(
            requests,
            { showName, title, background, darken, look }
        )
    }
</script>

<div class="main">
    <div class="form">
    <p class="hint">{#if edit}Change the list, then click Update the slides. The background stays as it is.{:else}Type each person who needs prayer. Tick what it is for. The slides are laid out for you, and a long list is split over several slides.{/if}</p>

    <div class="grid header">
        <span>Needs prayer</span>
        <span>Requested by</span>
        <span class="c">Salvation</span>
        <span class="c">Healing</span>
        <span class="c">In hospital</span>
        <span>Other</span>
        <span />
    </div>

    <div class="list" bind:this={listElement}>
        {#each rows as row, i (row.id)}
            <div class="grid">
                <input class="name" bind:value={row.name} placeholder="Name" />
                <input bind:value={row.by} placeholder="Who sent it" />
                <label class="c"><input type="checkbox" bind:checked={row.salvation} aria-label="Salvation" /></label>
                <label class="c"><input type="checkbox" bind:checked={row.healing} aria-label="Healing" /></label>
                <label class="c"><input type="checkbox" bind:checked={row.hospital} aria-label="In hospital" /></label>
                <input bind:value={row.other} placeholder="e.g. surgery" on:keydown={(e) => e.key === "Enter" && i === rows.length - 1 && addRow(true)} />
                <button class="remove" title="Remove this row" on:click={() => (rows = rows.length > 1 ? rows.filter((a) => a.id !== row.id) : [blank()])}>
                    <Icon id="close" size={1} white />
                </button>
            </div>
        {/each}
    </div>

    <div class="buttons left">
        <MaterialButton variant="outlined" on:click={() => addRow(true)}>
            <Icon id="add" right white />
            Add another person
        </MaterialButton>
    </div>

    <div class="options">
        <label>Slide title <input bind:value={title} placeholder="Prayer Requests" /></label>
        {#if !edit}
        <label>Name of the show <input bind:value={showName} /></label>
        <div class="picker">
            <span>Background</span>
            <MaterialFilePicker label="" noLabel={false} value={background} title="Choose a background" filter={{ name: "Pictures and videos", extensions: mediaExtensions }} folder={backgroundFolder} on:change={(e) => chooseBackground(e.detail)} allowEmpty />
            {#if background}<button class="link" on:click={() => (background = "")}>No background</button>{/if}
        </div>
        <label class="inline"><input type="checkbox" bind:checked={darken} disabled={!background} /> Darken the background so the words are easy to read</label>
        {/if}
    </div>

    </div>

    <div class="side">
        <PrayerPreview requests={filled} {title} background={edit ? edit.background : background} darken={edit ? edit.darken : darken} bind:look />
    </div>

    <div class="buttons footer">
        <span class="summary">
            {#if filled.length}
                {filled.length} {filled.length === 1 ? "name" : "names"} on {pageCount} {pageCount === 1 ? "slide" : "slides"} (up to {MAX_PER_SLIDE} on each)
            {:else}
                Add at least one name
            {/if}
        </span>
        <MaterialButton variant="contained" disabled={!filled.length} on:click={create}>
            <Icon id="check" right white />
            {edit ? "Update the slides" : "Make the slides"}
        </MaterialButton>
    </div>
</div>

<style>
    .main {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(300px, 440px);
        column-gap: 20px;
        row-gap: 10px;
        width: min(1420px, calc(100vw - 100px));
    }
    .form,
    .side {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
    }
    .footer {
        grid-column: 1 / -1;
    }
    .hint {
        white-space: normal;
        opacity: 0.8;
    }
    .grid {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1.5fr) 80px 80px 90px minmax(0, 1.2fr) 34px;
        gap: 8px;
        align-items: center;
    }
    .header {
        font-size: 0.85em;
        opacity: 0.7;
        padding: 0 2px;
    }
    .c {
        text-align: center;
        justify-self: center;
    }
    .list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        /* gives up height first on a short window */
        min-height: 90px;
        max-height: clamp(90px, calc(100vh - 600px), 30vh);
        flex-shrink: 0;
        overflow-y: auto;
        padding-right: 4px;
    }
    input:not([type="checkbox"]) {
        background-color: var(--primary-darker);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        padding: 8px;
        font: inherit;
        min-width: 0;
    }
    input[type="checkbox"] {
        width: 20px;
        height: 20px;
        accent-color: var(--secondary);
    }
    .remove {
        background: none;
        border: none;
        opacity: 0.5;
        cursor: pointer;
    }
    .remove:hover {
        opacity: 1;
    }
    .options {
        display: flex;
        flex-direction: column;
        gap: 8px;
        border-top: 1px solid var(--primary-lighter);
        padding-top: 10px;
    }
    .options > label,
    .picker {
        display: grid;
        grid-template-columns: 140px 1fr;
        align-items: center;
        gap: 8px;
    }
    .picker {
        grid-template-columns: 140px 1fr auto;
    }
    label.inline {
        display: flex;
        gap: 8px;
        align-items: center;
    }
    .link {
        background: none;
        border: none;
        color: var(--text);
        opacity: 0.7;
        text-decoration: underline;
        cursor: pointer;
    }
    .buttons {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        align-items: center;
    }
    .buttons.left {
        justify-content: flex-start;
    }
    /* the Make button stays in view while the rest scrolls */
    .footer {
        position: sticky;
        bottom: 0;
        z-index: 3;
        background-color: var(--primary);
        border-top: 1px solid var(--primary-lighter);
        padding: 10px 0;
    }
    .summary {
        margin-right: auto;
        opacity: 0.75;
    }
</style>

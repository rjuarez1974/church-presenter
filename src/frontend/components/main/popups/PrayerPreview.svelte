<script lang="ts">
    // Shows the prayer slides as they will be made, with the choices for how they look.
    import { buildPrayerPages } from "../../../converters/prayer"
    import { DEFAULT_LOOK, type PrayerLook, type PrayerRequest } from "../../../converters/prayerText"
    import { videoExtensions } from "../../../values/extensions"
    import { encodeFilePath, getExtension } from "../../helpers/media"
    import MaterialFontDropdown from "../../inputs/MaterialFontDropdown.svelte"
    import Textbox from "../../slide/Textbox.svelte"
    import Zoomed from "../../slide/Zoomed.svelte"

    export let requests: PrayerRequest[]
    export let title: string
    export let background: string
    export let darken: boolean
    export let look: PrayerLook

    const example = (name: string, by: string, healing: boolean) => ({ name, by, salvation: false, healing, hospital: false, other: "" })
    const EXAMPLES: PrayerRequest[] = [example("First name", "Who sent it", true), example("Second name", "", true), example("Third name", "Who sent it", false)]

    $: isExample = !requests.length
    $: pages = buildPrayerPages(isExample ? EXAMPLES : requests, { title, background, darken, look })
    let page = 0
    $: if (page > pages.length - 1) page = Math.max(0, pages.length - 1)
    $: items = pages[page] || []

    $: isVideo = videoExtensions.includes(getExtension(background))
    // the size actually used, which is smaller than the one picked when the names don't fit
    $: used = Number(/font-size: (\d+)px;/.exec(items.find((a) => a.prayer === "names")?.lines?.[0]?.text?.[0]?.style || "")?.[1] || 0)

    const placeOf = (value: string) => value as PrayerLook["place"]
    const change = (part: Partial<PrayerLook>) => (look = { ...look, ...part })
</script>

<span class="heading">Preview{#if isExample} (example names){/if}</span>

<div class="screen">
    <Zoomed background="#000000" resolution={{ width: 1920, height: 1080 }}>
        {#if background}
            {#key background}
                {#if isVideo}
                    <!-- svelte-ignore a11y-media-has-caption -->
                    <video class="behind" src={encodeFilePath(background)} muted />
                {:else}
                    <img class="behind" src={encodeFilePath(background)} alt="" />
                {/if}
            {/key}
        {/if}
        {#key JSON.stringify(items)}
            {#each items as item}
                <Textbox {item} ref={{ type: "template", id: "prayer_preview" }} dynamicValues={false} isTemplatePreview preview />
            {/each}
        {/key}
    </Zoomed>
</div>

{#if pages.length > 1}
    <div class="pages">
        <button disabled={page === 0} on:click={() => page--}>‹</button>
        <span>Slide {page + 1} of {pages.length}</span>
        <button disabled={page >= pages.length - 1} on:click={() => page++}>›</button>
    </div>
{/if}

<MaterialFontDropdown label="Font" value={look.font} on:change={(e) => change({ font: e.detail || "" })} allowEmpty />

<label class="row">
    <span>Name size</span>
    <input type="range" min="30" max="100" step="2" value={look.size || used || 100} on:input={(e) => change({ size: Number(e.currentTarget.value) })} />
    <span class="value">{look.size ? look.size : "Auto"}</span>
</label>
{#if look.size && used && used < look.size}
    <span class="note">These names only fit up to size {used}.</span>
{/if}

<MaterialFontDropdown label="Title font" value={look.titleFont} on:change={(e) => change({ titleFont: e.detail || "" })} allowEmpty />

<label class="row">
    <span>Columns</span>
    <select value={look.columns} on:change={(e) => change({ columns: Number(e.currentTarget.value) })}>
        <option value={0}>Auto</option>
        <option value={1}>1</option>
        <option value={2}>2</option>
        <option value={3}>3</option>
    </select>
</label>
<label class="row">
    <span>Names sit</span>
    <select value={look.place} on:change={(e) => change({ place: placeOf(e.currentTarget.value) })}>
        <option value="">High</option>
        <option value="middle">Middle</option>
        <option value="lower">Low</option>
    </select>
</label>

<label class="check"><input type="checkbox" checked={look.capitals} on:change={(e) => change({ capitals: e.currentTarget.checked })} /> Names in CAPITALS</label>
<label class="check"><input type="checkbox" checked={look.showNeeds} on:change={(e) => change({ showNeeds: e.currentTarget.checked })} /> Show what it is for</label>
<label class="check"><input type="checkbox" checked={look.showBy} on:change={(e) => change({ showBy: e.currentTarget.checked })} /> Show who requested it</label>

<label class="row">
    <span>Bottom line</span>
    <input class="text" value={look.verse} placeholder="e.g. a Bible verse" on:input={(e) => change({ verse: e.currentTarget.value })} />
</label>

<label class="row">
    <span>Name color</span>
    <input type="color" value={look.nameColor} on:input={(e) => change({ nameColor: e.currentTarget.value })} />
</label>
<label class="row">
    <span>Title color</span>
    <input type="color" value={look.titleColor || look.accentColor} on:input={(e) => change({ titleColor: e.currentTarget.value })} />
</label>
<label class="row">
    <span>"For" color</span>
    <input type="color" value={look.accentColor} on:input={(e) => change({ accentColor: e.currentTarget.value, titleColor: look.titleColor || look.accentColor })} />
</label>

<button class="link" on:click={() => (look = { ...DEFAULT_LOOK })}>Back to the normal look</button>

<style>
    .heading {
        font-size: 0.85em;
        opacity: 0.7;
    }
    .screen {
        width: 100%;
        aspect-ratio: 16/9;
        flex-shrink: 0;
        border: 1px solid var(--primary-lighter);
        /* stays in view while the choices below it are scrolled */
        position: sticky;
        top: 0;
        z-index: 20;
        background: var(--primary);
    }
    .behind {
        position: absolute;
        top: 0;
        left: 0;
        width: 1920px;
        height: 1080px;
        object-fit: contain;
    }
    .pages {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 14px;
    }
    .pages button {
        background: var(--primary-darker);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        width: 34px;
        height: 30px;
        cursor: pointer;
    }
    .pages button:disabled {
        opacity: 0.3;
    }
    .row {
        display: grid;
        grid-template-columns: 100px minmax(0, 1fr) 40px;
        align-items: center;
        gap: 8px;
    }
    select,
    .text {
        grid-column: 2 / -1;
        background-color: var(--primary-darker);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        padding: 6px;
        font: inherit;
        min-width: 0;
    }
    .check {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .check input {
        width: 18px;
        height: 18px;
        accent-color: var(--secondary);
    }
    .value {
        text-align: end;
        opacity: 0.7;
    }
    .note {
        font-size: 0.85em;
        opacity: 0.7;
        white-space: normal;
    }
    input[type="color"] {
        width: 60px;
        height: 30px;
        background: none;
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        cursor: pointer;
    }
    .link {
        align-self: flex-start;
        background: none;
        border: none;
        color: var(--text);
        opacity: 0.7;
        text-decoration: underline;
        cursor: pointer;
    }
</style>

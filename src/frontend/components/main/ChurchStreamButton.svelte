<script lang="ts">
    import { outputState, outputs, special } from "../../stores"
    import { churchStreamError, churchStreamOn, startChurchStream, stopChurchStream } from "../../utils/churchStream"
    import { save as saveData } from "../../utils/save"
    import { getScreens } from "../../utils/screens"
    import Icon from "../helpers/Icon.svelte"
    import { toggleOutputs } from "../helpers/output"

    let setup = false
    let url = ""
    let key = ""

    // the app's own right-click and keyboard shortcuts get in the way here, so copy and paste are handled in the box
    type Field = "url" | "key"
    let menu: { field: Field; x: number; y: number } | null = null

    async function paste(field: Field) {
        menu = null
        const text = (await navigator.clipboard.readText().catch(() => "")).trim()
        if (!text) return
        if (field === "url") url = text
        else key = text
    }

    function copy(field: Field) {
        menu = null
        navigator.clipboard.writeText(field === "url" ? url : key).catch(() => null)
    }

    function rightClick(e: MouseEvent, field: Field) {
        menu = { field, x: e.clientX, y: e.clientY }
    }

    function keys(e: KeyboardEvent, field: Field) {
        if (e.key === "Escape") return
        // typing here must never move slides
        e.stopPropagation()
        if (e.key === "Enter") return save()
        if (!e.ctrlKey && !e.metaKey) return

        const pressed = e.key.toLowerCase()
        if (!["v", "c", "a"].includes(pressed)) return
        e.preventDefault()
        if (pressed === "v") paste(field)
        else if (pressed === "c") copy(field)
        else (e.target as HTMLInputElement).select()
    }

    function openSetup() {
        url = $special.churchStream?.url || ""
        key = $special.churchStream?.key || ""
        setup = true
    }

    function turnOn() {
        // the pictures are taken from the projector, so it has to be on
        const projector = getScreens($outputs, $outputState).find((screen) => screen.key !== "singers")
        if (projector?.ids.length && !projector.on) toggleOutputs(projector.ids, { state: true })
        startChurchStream()
    }

    function click() {
        if ($churchStreamOn) stopChurchStream()
        else if (!$special.churchStream?.url) openSetup()
        else turnOn()
    }

    function save() {
        if (!url.trim()) return
        menu = null
        special.update((a) => ({ ...a, churchStream: { url: url.trim(), key: key.trim() } }))
        setup = false
        // kept right away, so it is still there next Sunday
        setTimeout(() => saveData(), 500)
        if (url.trim() && !$churchStreamOn) turnOn()
    }

    $: title = $churchStreamOn ? $churchStreamError || "Online listeners see the slides and videos. Click to stop" : "Show slides and videos to online listeners. Right click to set up"
</script>

<button class="screen" class:on={$churchStreamOn} class:failed={!!$churchStreamError} {title} on:click={click} on:contextmenu|preventDefault={openSetup}>
    <Icon id="cloud" size={1} white />
    <span>Church stream</span>
</button>

{#if setup}
    <!-- svelte-ignore a11y-no-static-element-interactions a11y-click-events-have-key-events -->
    <div class="setup" on:contextmenu|preventDefault|stopPropagation on:click={() => (menu = null)}>
        <b>Church stream</b>
        <label for="church-stream-url">Server address</label>
        <span>
            <input id="church-stream-url" bind:value={url} placeholder="https://" spellcheck="false" on:keydown={(e) => keys(e, "url")} on:contextmenu|preventDefault|stopPropagation={(e) => rightClick(e, "url")} />
            <button on:click={() => paste("url")}>Paste</button>
        </span>
        <label for="church-stream-key">Key</label>
        <span>
            <input id="church-stream-key" type="password" bind:value={key} on:keydown={(e) => keys(e, "key")} on:contextmenu|preventDefault|stopPropagation={(e) => rightClick(e, "key")} />
            <button on:click={() => paste("key")}>Paste</button>
        </span>
        {#if $churchStreamError}<p>{$churchStreamError}</p>{/if}
        <div>
            <button on:click={() => (setup = false)}>Cancel</button>
            <button class="save" disabled={!url.trim()} on:click={save}>Save and turn on</button>
        </div>

        {#if menu}
            {@const field = menu.field}
            <section style="left: {menu.x}px; top: {menu.y}px;">
                <button on:click|stopPropagation={() => paste(field)}>Paste</button>
                <button on:click|stopPropagation={() => copy(field)}>Copy</button>
            </section>
        {/if}
    </div>
{/if}

<style>
    .screen {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 0 8px;
        background: none;
        border: none;
        border-bottom: 2px solid transparent;
        color: var(--text);
        opacity: 0.6;
        cursor: pointer;
        font-size: 0.7em;
        white-space: nowrap;
    }
    .screen.on {
        opacity: 1;
        border-bottom-color: var(--secondary);
    }
    .screen.failed {
        border-bottom-color: orange;
        color: orange;
    }
    .setup {
        position: absolute;
        top: 42px;
        inset-inline-end: 8px;
        z-index: 100;
        width: 320px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px;
        background: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
        box-shadow: 0 4px 16px rgb(0 0 0 / 0.6);
    }
    .setup label {
        font-size: 0.85em;
        margin-bottom: -6px;
    }
    .setup span {
        display: flex;
        gap: 6px;
    }
    .setup input {
        flex: 1;
        min-width: 0;
        padding: 6px;
        background: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        color: var(--text);
    }
    .setup span button,
    .setup section button {
        padding: 6px 12px;
        border-radius: 4px;
        border: 1px solid var(--primary-lighter);
        background: var(--primary);
        color: var(--text);
        cursor: pointer;
    }
    .setup section {
        position: fixed;
        z-index: 200;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 120px;
        padding: 6px;
        background: var(--primary-darkest, #111);
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
        box-shadow: 0 4px 16px rgb(0 0 0 / 0.6);
    }
    .setup div {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
    }
    .setup div button {
        padding: 6px 12px;
        border-radius: 4px;
        border: 1px solid var(--primary-lighter);
        background: var(--primary);
        color: var(--text);
        cursor: pointer;
    }
    .setup div button.save {
        border-color: var(--secondary);
    }
    .setup p {
        color: orange;
        font-size: 0.85em;
    }
</style>

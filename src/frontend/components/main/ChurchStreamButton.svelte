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
    <div class="setup">
        <b>Church stream</b>
        <label>Server address<input bind:value={url} placeholder="https://" spellcheck="false" /></label>
        <label>Key<input type="password" bind:value={key} /></label>
        {#if $churchStreamError}<p>{$churchStreamError}</p>{/if}
        <div>
            <button on:click={() => (setup = false)}>Cancel</button>
            <button class="save" disabled={!url.trim()} on:click={save}>Save and turn on</button>
        </div>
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
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.85em;
    }
    .setup input {
        padding: 6px;
        background: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        color: var(--text);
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

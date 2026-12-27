<script lang="ts">
    import { onDestroy } from "svelte"
    import { send } from "../util/socket"
    import { screens } from "../util/stores"

    // turning a screen off takes a second tap, so a brush of the phone can't black out the room
    let asking = ""
    let timeout: any = null

    function press(screen: { key: string; on: boolean }) {
        clearTimeout(timeout)
        if (screen.on && asking !== screen.key) {
            asking = screen.key
            timeout = setTimeout(() => (asking = ""), 3000)
            return
        }

        asking = ""
        send("SCREENS", { screen: screen.key, state: !screen.on })
    }

    onDestroy(() => clearTimeout(timeout))
</script>

{#if $screens.some((a) => a.ids.length)}
    <div class="screens">
        {#each $screens as screen}
            <button class:on={screen.on} class:asking={asking === screen.key} disabled={!screen.ids.length} on:click={() => press(screen)}>
                {asking === screen.key ? "Tap again to turn off" : `${screen.name}: ${screen.ids.length ? (screen.on ? "On" : "Off") : "Not set up"}`}
            </button>
        {/each}
    </div>
{/if}

<style>
    .screens {
        display: flex;
        gap: 6px;
        padding: 6px;
    }

    button {
        flex: 1;
        min-height: 40px;
        border: 2px solid var(--primary-lighter);
        border-radius: 8px;
        background: var(--primary-darker);
        color: var(--text);
        font-size: 0.9em;
        font-weight: bold;
    }
    button.on {
        border-color: var(--secondary);
        background: var(--secondary);
        color: var(--secondary-text);
    }
    button.asking {
        border-color: var(--secondary);
        background: var(--primary-darker);
        color: var(--text);
    }
    button:disabled {
        opacity: 0.5;
    }
</style>

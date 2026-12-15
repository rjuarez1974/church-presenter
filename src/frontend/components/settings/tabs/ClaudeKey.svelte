<script lang="ts">
    import { onMount } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { requestMain } from "../../../IPC/main"
    import { claudeStatus, refreshClaudeStatus } from "../../../utils/claude"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../../inputs/MaterialTextInput.svelte"

    let keyInput = ""
    let testing = false

    onMount(() => {
        refreshClaudeStatus(true)
    })

    async function save(key: string) {
        testing = true
        const status = await requestMain(Main.CLAUDE_SET_KEY, { key })
        if (status) claudeStatus.set(status)
        keyInput = ""
        testing = false
    }
</script>

<h4 style="margin-top: 25px;">Check songs with Claude</h4>
<div class="faded">Paste an API key from platform.claude.com. The "Check with Claude" button appears in the song editor when the key works. A song's words are sent to Anthropic only when you press it.</div>

<MaterialTextInput label="Claude API key" value={keyInput} type="password" pasteBtn on:change={(e) => e.detail && save(e.detail)} />

<div class="faded">
    {#if testing}
        Testing the key...
    {:else if $claudeStatus.ready}
        ✓ A key is saved and working.
    {:else if $claudeStatus.hasKey}
        {$claudeStatus.error}
    {:else}
        No key added.
    {/if}
</div>

{#if $claudeStatus.hasKey}
    <MaterialButton variant="outlined" on:click={() => save("")}>Remove key</MaterialButton>
{/if}

<style>
    .faded {
        opacity: 0.7;
        font-size: 0.9em;
        padding: 6px 0;
        white-space: normal;
    }
</style>

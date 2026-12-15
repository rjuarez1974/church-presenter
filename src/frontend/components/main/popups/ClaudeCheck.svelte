<script lang="ts">
    import { Main } from "../../../../types/IPC/Main"
    import type { SongCheckResult } from "../../../../types/ai/SongCheck"
    import { requestMain } from "../../../IPC/main"
    import { popupData, refreshEditSlide, showsCache } from "../../../stores"
    import { refreshClaudeStatus } from "../../../utils/claude"
    import { formatForCheck, getSongLines, setSongLine, type SongLine } from "../../../utils/songLines"
    import { history } from "../../helpers/history"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import Loader from "../Loader.svelte"

    const showId: string = $popupData?.showId || ""

    let loading = true
    let error = ""
    let notes: string[] = []
    let changes: { entry: SongLine; text: string; reason: string }[] = []

    check()
    async function check() {
        const lines = getSongLines($showsCache[showId]?.slides)
        if (!lines.length) {
            loading = false
            return
        }

        const result: SongCheckResult | undefined = await requestMain(Main.CLAUDE_CHECK_SONG, { text: formatForCheck(lines) })
        loading = false
        error = result ? result.error || "" : "Couldn't check the song. Try again."
        if (error) {
            refreshClaudeStatus(true)
            return
        }

        notes = result!.notes
        changes = result!.changes.flatMap((change) => {
            const entry = lines.find((a) => a.number === change.line)
            return entry && entry.text !== change.text ? [{ entry, text: change.text, reason: change.reason }] : []
        })
    }

    function accept(list: typeof changes) {
        const data = list.reduce((slides, change) => setSongLine(slides, change.entry, change.text), $showsCache[showId].slides)
        history({ id: "UPDATE", newData: { key: "slides", data }, oldData: { id: showId }, location: { page: "show", id: "show_key" } })
        // the open editor keeps its own copy of the text
        refreshEditSlide.set(true)
        skip(list)
    }

    function skip(list: typeof changes) {
        changes = changes.filter((a) => !list.includes(a))
    }
</script>

{#if loading}
    <div class="center"><Loader /><p>Claude is reading the song...</p></div>
{:else if error}
    <p class="center">{error}</p>
{:else}
    {#if !changes.length}
        <p class="center"><Icon id="check" right white /> No changes to make.</p>
    {/if}

    {#each changes as change (change.entry.number)}
        <div class="entry">
            <p class="old">{change.entry.text}</p>
            <p><b>{change.text}</b></p>
            <p class="faded">{change.reason}</p>
            <div class="choices">
                <MaterialButton variant="outlined" on:click={() => accept([change])}>Use this</MaterialButton>
                <MaterialButton on:click={() => skip([change])}>Skip</MaterialButton>
            </div>
        </div>
    {/each}

    {#if changes.length > 1}
        <MaterialButton style="margin-top: 15px;" variant="contained" on:click={() => accept(changes)}>
            <Icon id="check" right white />
            Use all {changes.length}
        </MaterialButton>
    {/if}

    {#if notes.length}
        <p class="faded" style="margin-top: 15px;">To look at by hand:</p>
        {#each notes as note}
            <p>• {note}</p>
        {/each}
    {/if}
{/if}

<style>
    .entry {
        padding: 10px 0;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .old {
        opacity: 0.6;
        text-decoration: line-through;
    }
    .faded {
        opacity: 0.6;
        font-size: 0.9em;
    }
    .choices {
        display: flex;
        gap: 6px;
        margin-top: 6px;
    }
    .center {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 20px;
        text-align: center;
    }
</style>

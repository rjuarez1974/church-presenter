<script lang="ts">
    import { popupData, refreshEditSlide, showsCache } from "../../../stores"
    import { getSongWords, replaceSongWord } from "../../../utils/spelling"
    import { history } from "../../helpers/history"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"

    const showId: string = $popupData?.showId || ""

    let added: string[] = []

    $: slides = $showsCache[showId]?.slides || {}
    $: wrong = getSongWords(slides)
        .filter((a) => !added.includes(a.word))
        .map((a) => ({ ...a, suggestions: window.api.checkSpelling(a.word) }))
        .filter((a) => a.suggestions !== null)

    function fix(from: string, to: string) {
        const data = replaceSongWord(slides, from, to)
        history({ id: "UPDATE", newData: { key: "slides", data }, oldData: { id: showId }, location: { page: "show", id: "show_key" } })
        // the open editor keeps its own copy of the text
        refreshEditSlide.set(true)
    }

    function addWord(word: string) {
        window.api.addToDictionary(word)
        added = [...added, word]
    }
</script>

{#if !wrong.length}
    <p class="empty"><Icon id="check" right white /> No spelling mistakes found.</p>
{:else}
    {#each wrong as entry (entry.word)}
        <div class="entry">
            <p><b>{entry.word}</b>{#if entry.count > 1}<span class="faded"> ({entry.count} times)</span>{/if}</p>
            <p class="faded line">{entry.line}</p>
            <div class="choices">
                {#each entry.suggestions || [] as suggestion}
                    <MaterialButton variant="outlined" on:click={() => fix(entry.word, suggestion)}>{suggestion}</MaterialButton>
                {/each}
                <MaterialButton title="Stop marking this word" on:click={() => addWord(entry.word)}>
                    <Icon id="dictionary" right white />
                    It's correct
                </MaterialButton>
            </div>
        </div>
    {/each}
{/if}

<style>
    .entry {
        padding: 10px 0;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .faded {
        opacity: 0.6;
    }
    .line {
        font-size: 0.9em;
    }
    .choices {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
    }
    .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    }
</style>

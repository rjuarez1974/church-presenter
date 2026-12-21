<script lang="ts">
    import { activePopup, os, popupData } from "../../../stores"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import type { DeleteWarning } from "../../helpers/deleteWarning"

    const warning: DeleteWarning = $popupData.warning || { names: [], canRemove: false }
    const names = warning.names.join(", ")
    const what = !names ? "this slide" : warning.partial ? `this slide of ${names}` : names
    const undoKeys = $os.platform === "darwin" ? "Cmd+Z" : "Ctrl+Z"

    function choose(value: "remove" | "delete") {
        popupData.set({ ...$popupData, id: "delete_slide_warning", value })
    }
    function cancel() {
        popupData.set({})
        activePopup.set(null)
    }
</script>

<div class="main">
    <p class="question">Are you sure you want to permanently delete <b>{what}</b>? The words will be erased from this show.</p>
    {#if warning.elsewhere}
        <p>It is also used in another arrangement of this show.</p>
    {/if}

    {#if warning.canRemove}
        <div class="how">
            <p><b>Just don't want it this time? Choose Remove.</b></p>
            <p>Remove takes the whole part out of the running order and keeps the words.</p>
            <p>To put it back: open the <b>Groups</b> tab on the right and drag its name to where you want it. Clicking the name adds it at the end.</p>
        </div>
    {/if}
    <p class="small">If you delete by mistake, press <b>{undoKeys}</b> right away to undo.</p>

    <div class="buttons">
        <MaterialButton variant="outlined" on:click={cancel}>Cancel</MaterialButton>
        {#if warning.canRemove}
            <MaterialButton variant="contained" on:click={() => choose("remove")}>
                <Icon id="remove" right white />
                Remove (keep the words)
            </MaterialButton>
        {/if}
        <MaterialButton variant="outlined" style="border-color: #ff5454;color: #ff5454;" on:click={() => choose("delete")}>
            <Icon id="delete" right white />
            Delete permanently
        </MaterialButton>
    </div>
</div>

<style>
    .main {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: min(620px, 80vw);
    }
    p {
        white-space: normal;
    }
    .question {
        font-size: 1.1em;
    }
    .how {
        display: flex;
        flex-direction: column;
        gap: 6px;
        background-color: var(--primary-darker);
        border-radius: 6px;
        padding: 12px 16px;
    }
    .small {
        font-size: 0.85em;
        opacity: 0.75;
    }
    .buttons {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        flex-wrap: wrap;
    }
</style>

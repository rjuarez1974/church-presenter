<script lang="ts">
    import { activePopup, activeProject, activeShow, cachedShowsData, outputs, outLocked, projects, showsCache } from "../../../stores"
    import { addProjectItem } from "../../../converters/project"
    import { clickSlide } from "../../helpers/clickSlide"
    import { history } from "../../helpers/history"
    import { getExtension, getFileName, removeExtension } from "../../helpers/media"
    import { getActiveOutputs } from "../../helpers/output"
    import { loadShows } from "../../helpers/setShow"
    import { getCachedShow } from "../../helpers/show"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import Slide from "../../slide/Slide.svelte"

    $: project = $projects[$activeProject || ""]
    $: items = project?.shows || []

    // every show in the service needs to be read before its slides can be drawn
    $: missing = items.filter((a) => (a.type || "show") === "show" && !$showsCache[a.id]).map((a) => a.id)
    $: if (missing.length) loadShows(missing)

    let closed: { [key: number]: boolean } = {}

    function getSlides(id: string, shows: any, cached: any) {
        const show = shows[id]
        if (!show) return []
        return getCachedShow(id, show.settings?.activeLayout, cached)?.layout || []
    }

    $: outSlide = $outputs[getActiveOutputs($outputs, true, true, true)[0]]?.out?.slide

    function select(item: any, index: number) {
        if ($activeShow?.id !== item.id || $activeShow?.index !== index) activeShow.set({ ...item, index })
    }

    function open(item: any, index: number, e: any, slideIndex: number) {
        select(item, index)
        if ($outLocked || e.ctrlKey || e.metaKey || e.shiftKey) return

        const layoutId = $showsCache[item.id]?.settings?.activeLayout
        // the screen needs to know which entry of the service this is
        setTimeout(() => clickSlide(item.id, layoutId, slideIndex, !e.altKey))
    }

    function title(item: any, shows: any) {
        if ((item.type || "show") === "show") return shows[item.id]?.name || item.name || "Unnamed"
        return item.name || removeExtension(getFileName(item.id))
    }

    // keep the song being worked on in sight
    function follow(node: HTMLElement, active: boolean) {
        const show = (on: boolean) => on && setTimeout(() => node.scrollIntoView({ block: "nearest" }), 100)
        show(active)
        return { update: show }
    }

    // drag a title to move a song up or down
    let dragged: number | null = null
    function move(to: number) {
        if (dragged === null || dragged === to) return

        const list = [...items]
        const [item] = list.splice(dragged, 1)
        list.splice(to, 0, item)
        dragged = null
        history({ id: "UPDATE", newData: { key: "shows", data: list }, oldData: { id: $activeProject! }, location: { page: "show", id: "project_ref" } })
    }

    function newSlide() {
        const id = $activeShow?.id
        if (!id || !$showsCache[id]) return
        history({ id: "SLIDES" })
    }

    $: canAdd = $activeShow?.id && ($activeShow.type || "show") === "show" && $showsCache[$activeShow.id] && !items.some((a) => a.id === $activeShow?.id)
    $: canSlide = !!($activeShow?.id && ($activeShow.type || "show") === "show" && $showsCache[$activeShow.id])
</script>

<div class="order">
    <div class="header">Service order · {project?.name || ""}</div>

    <div class="list">
        {#each items as item, index (index + item.id)}
            {@const isShow = (item.type || "show") === "show"}
            {@const active = $activeShow?.id === item.id && $activeShow?.index === index}
            <div class="section" use:follow={active} role="none" on:dragover|preventDefault on:drop|preventDefault|stopPropagation={() => move(index)}>
                <button
                    class="title"
                    class:active
                    draggable="true"
                    on:dragstart={() => (dragged = index)}
                    on:click={() => {
                        if (active || !isShow) closed[index] = !closed[index]
                        select(item, index)
                    }}
                >
                    <span class="arrow">{isShow ? (closed[index] ? "▸" : "▾") : "▪"}</span>
                    <span class="name">{title(item, $showsCache)}</span>
                </button>

                {#if isShow && !closed[index] && $showsCache[item.id]}
                    {@const slides = getSlides(item.id, $showsCache, $cachedShowsData)}
                    <div class="slides">
                        {#each slides as layoutSlide, i}
                            {@const slide = $showsCache[item.id].slides?.[layoutSlide.id]}
                            {#if slide && !layoutSlide.disabled}
                                {@const onScreen = outSlide?.id === item.id && outSlide?.index === i && (outSlide?.projectIndex === undefined || outSlide?.projectIndex === index)}
                                <div class="thumb" role="none" on:mousedown|capture={() => select(item, index)}>
                                    <Slide showId={item.id} {slide} show={$showsCache[item.id]} layoutSlides={slides} {layoutSlide} index={i} color={layoutSlide.color} output={onScreen ? { color: "#ff007b", line: 0, maxLines: 0, cached: false } : null} active={onScreen} columns={1} icons noQuickEdit centerPreview on:click={(e) => open(item, index, e, i)} />
                                </div>
                            {/if}
                        {/each}
                    </div>
                {:else if !isShow && item.type !== "section" && !closed[index]}
                    <p class="kind">{getExtension(item.id) || item.type}</p>
                {/if}
            </div>
        {/each}

        {#if !items.length}
            <p class="hint">Drag songs and slides here in the order you'll use them</p>
        {/if}
    </div>

    <div class="buttons">
        {#if canAdd}
            <MaterialButton style="padding: 3px 8px;min-height: 28px;font-size: 0.9em;" variant="outlined" icon="add" on:click={() => addProjectItem({ id: $activeShow?.id || "" })}>Add "{$showsCache[$activeShow?.id || ""]?.name}"</MaterialButton>
        {/if}
        <MaterialButton style="padding: 3px 8px;min-height: 28px;font-size: 0.9em;" variant="outlined" icon="add" disabled={!canSlide} on:click={newSlide}>New slide</MaterialButton>
        <MaterialButton style="padding: 3px 8px;min-height: 28px;font-size: 0.9em;" variant="outlined" icon="add" on:click={() => activePopup.set("show")}>New song or slide show</MaterialButton>
    </div>
</div>

<style>
    .order {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }

    .header {
        padding: 6px 10px;
        font-weight: 600;
        border-bottom: 1px solid var(--primary-lighter);
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .list {
        flex: 1;
        overflow-y: auto;
    }

    .title {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 6px 8px;
        border: none;
        border-inline-start: 3px solid transparent;
        background: var(--primary-darkest);
        color: var(--text);
        font: inherit;
        font-weight: 600;
        text-align: start;
        cursor: pointer;
    }
    .title.active {
        border-inline-start-color: var(--secondary);
    }

    .arrow {
        opacity: 0.6;
    }

    .name {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .slides {
        display: flex;
        flex-direction: column;
        padding: 3px 3px 6px 10px;
    }

    .thumb {
        display: flex;
    }

    .kind,
    .hint {
        padding: 4px 12px;
        opacity: 0.6;
        white-space: normal;
    }

    .hint {
        padding-top: 30px;
        text-align: center;
    }

    .buttons {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 4px 6px;
        border-top: 1px solid var(--primary-lighter);
    }
</style>

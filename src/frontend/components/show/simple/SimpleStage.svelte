<script lang="ts">
    import { activeShow, cachedShowsData, outLocked, outputs, showsCache } from "../../../stores"
    import { clickSlide } from "../../helpers/clickSlide"
    import { getActiveOutputs } from "../../helpers/output"
    import { getCachedShow } from "../../helpers/show"
    import Slide from "../../slide/Slide.svelte"
    import Show from "../Show.svelte"

    $: id = $activeShow && ($activeShow.type || "show") === "show" ? $activeShow.id : ""
    $: show = id ? $showsCache[id] : undefined
    $: slides = show ? getCachedShow(id, show.settings?.activeLayout, $cachedShowsData)?.layout || [] : []

    $: outSlide = $outputs[getActiveOutputs($outputs, true, true, true)[0]]?.out?.slide
    $: onScreen = !!outSlide && outSlide.id === id

    // follow the screen (remote clicker), else the first slide
    let selected = 0
    $: if (id) selected = 0
    $: if (onScreen) selected = outSlide?.index ?? 0
    $: layoutSlide = slides[selected] || slides[0]
    $: slide = layoutSlide ? show?.slides?.[layoutSlide.id] : undefined

    function click(e: any) {
        if ($outLocked || e.ctrlKey || e.metaKey || e.shiftKey) return
        clickSlide(id, show!.settings?.activeLayout, slides.indexOf(layoutSlide), !e.altKey)
    }
</script>

{#if show && slide}
    <div class="stage">
        <p class="name">{show.name} · slide {slides.indexOf(layoutSlide) + 1} of {slides.length}</p>
        <div class="big">
            {#key id + layoutSlide.id}
                <Slide showId={id} {slide} {show} layoutSlides={slides} {layoutSlide} index={slides.indexOf(layoutSlide)} color={layoutSlide.color} output={onScreen ? { color: "#ff007b", line: 0, maxLines: 0, cached: false } : null} active={onScreen} columns={1} icons centerPreview on:click={click} />
            {/key}
        </div>
        <p class="help">{onScreen ? "This slide is on the screen" : "Click the slide to put it on the screen"}</p>
    </div>
{:else}
    <Show />
{/if}

<style>
    .stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        padding: 10px 20px;
        overflow: auto;
    }

    .big {
        display: flex;
        width: 100%;
        max-width: calc((100vh - 460px) * 1.78);
        min-width: 320px;
    }

    .name {
        font-weight: 600;
        padding-bottom: 8px;
    }

    .help {
        opacity: 0.6;
        padding-top: 8px;
    }
</style>

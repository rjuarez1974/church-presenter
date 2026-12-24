<script lang="ts">
    // Volume sliders for what a slide plays: its background video and the audio attached to it
    import { AudioPlayer } from "../../audio/audioPlayer"
    import { activeEdit, activeShow, media, outputs, playingVideos, showsCache } from "../../stores"
    import { clone } from "../helpers/array"
    import { getExtension, getFileName, getMediaType, removeExtension } from "../helpers/media"
    import { setOutput } from "../helpers/output"
    import { getLayoutRef } from "../helpers/show"
    import { updateStore } from "../helpers/update"
    import { VideoPlayer } from "../media/video/videoPlayer"

    type Sound = { id: string; path: string; name: string; video: boolean }

    $: showId = $activeShow?.id || ""
    $: show = $showsCache[showId]
    $: data = show && $activeEdit.slide !== null && $activeEdit.slide !== undefined ? getLayoutRef(showId)[$activeEdit.slide]?.data || {} : {}

    let sounds: Sound[] = []
    $: sounds = getSounds(data)

    // a video or audio file placed on the slide as a box never makes a sound
    let silent: string[] = []
    $: silent = getSilent(data && show)

    function getSilent(_: any): string[] {
        if ($activeEdit.slide === null || $activeEdit.slide === undefined || !show) return []
        const slideId = getLayoutRef(showId)[$activeEdit.slide]?.id || ""

        return (show.slides?.[slideId]?.items || [])
            .filter((item) => item.type === "media" && ["video", "audio"].includes(getMediaType(getExtension(item.src || ""))))
            .map((item) => removeExtension(getFileName(item.src || "")))
    }

    function getSounds(slide: any): Sound[] {
        const list: Sound[] = []
        const toSound = (id: string, video: boolean) => {
            const file = show?.media?.[id]
            if (file?.path) list.push({ id, path: file.path, name: removeExtension(getFileName(file.path)), video })
        }

        const background = show?.media?.[slide.background || ""]?.path || ""
        if (background && getMediaType(getExtension(background)) === "video") toSound(slide.background, true)
        ;(slide.audio || []).forEach((id: string) => toSound(id, false))

        return list
    }

    function setVolume(sound: Sound, percent: number) {
        const value = percent / 100
        // a video dragged onto a slide starts with its sound off: moving the slider turns it on
        if (sound.video && value > 0) unmute(sound)
        updateStore("media", { keys: [sound.path, "volume"], value })

        // hear the change right away when it is already playing
        if (!sound.video) {
            setTimeout(() => AudioPlayer.updateVolume(sound.path))
            return
        }

        // a playing video keeps the level it started with, so change that one too
        playingVideos.update((videos) => {
            videos.forEach((video) => {
                if (video.path !== sound.path) return
                video.volume = value
                if (value > 0 && video.audio) video.audio.muted = false
            })
            return videos
        })
        VideoPlayer.updateProperties(sound.path)
        VideoPlayer.updateVolume(sound.path)
        Object.entries($outputs).forEach(([outputId, output]) => {
            const background = output?.out?.background
            if ((background?.path || background?.id) !== sound.path) return

            setOutput("background", { ...clone(background), volume: value, muted: value === 0 && background.muted }, false, outputId)
        })
    }

    function unmute(sound: Sound) {
        if (show?.media?.[sound.id]?.muted === false) return

        showsCache.update((shows) => {
            const file = shows[showId]?.media?.[sound.id]
            if (file) file.muted = false
            return shows
        })
    }
</script>

{#if sounds.length || silent.length}
    <div class="sound">
        <p class="title">Volume</p>
        {#each sounds as sound (sound.id + sound.video)}
            {@const off = sound.video && show?.media?.[sound.id]?.muted !== false}
            {@const percent = off ? 0 : Math.round(($media[sound.path]?.volume ?? 1) * 100)}
            <label>
                <span class="name" title={sound.path}>{sound.video ? "Video" : "Audio"}: {sound.name}</span>
                <span class="row">
                    <input type="range" min="0" max="125" step="1" value={percent} on:input={(e) => setVolume(sound, Number(e.currentTarget.value))} />
                    <span class="value">{off ? "Off" : percent + "%"}</span>
                </span>
            </label>
        {/each}
        {#each silent as name}
            <p class="note">"{name}" is placed as a box on the slide, so it makes no sound. Delete the box, then in Show drag the file onto the slide's small picture.</p>
        {/each}
    </div>
{/if}

<style>
    .sound {
        flex-shrink: 0;
        max-height: 45%;
        overflow-y: auto;
        padding: 8px 10px 12px;
        border-bottom: 2px solid var(--primary-lighter);
    }

    .title {
        font-weight: 600;
        padding-bottom: 4px;
    }

    label {
        display: block;
        padding-top: 6px;
    }

    .name {
        display: block;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: 0.85em;
        opacity: 0.85;
    }

    .note {
        padding-top: 6px;
        font-size: 0.85em;
        white-space: normal;
        opacity: 0.85;
    }

    .row {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    input {
        flex: 1;
        min-width: 0;
        height: 24px;
        cursor: pointer;
        accent-color: var(--secondary);
    }

    .value {
        min-width: 44px;
        text-align: right;
        font-variant-numeric: tabular-nums;
    }
</style>

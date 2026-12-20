<script lang="ts">
    import qrcode from "qrcode-generator"
    import { onDestroy } from "svelte"
    import { fade, fly } from "svelte/transition"
    import { Main } from "../../../types/IPC/Main"
    import { requestMain } from "../../IPC/main"
    import { connections, disabledServers, ports } from "../../stores"
    import { translateText } from "../../utils/language"
    import { chatMessages, chatOpen, chatToast, respondToChatMessage, sendOutgoingChatMessage, toggleChat } from "./chat"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Center from "../system/Center.svelte"
    import ChatView from "./ChatView.svelte"

    $: hasMessages = $chatMessages.length > 0
    $: stageConnected = Object.keys($connections.STAGE || {}).length > 0

    $: sharedMessages = $chatMessages.map((msg) => ({
        id: msg.id,
        text: msg.text,
        isOutgoing: msg.direction === "outgoing",
        sender: msg.sender,
        timestamp: msg.timestamp,
        raw: msg
    }))

    // QR code that opens the chat on a phone
    let showQr = false
    let ip = ""
    let qrSvg = ""

    $: if ($chatOpen) loadAddress()
    async function loadAddress() {
        ip = ((await requestMain(Main.IP)) || [])[0] || ""
    }

    $: serverOff = $disabledServers.stage === true
    $: url = ip ? `http://${ip}:${$ports.stage || 5511}/?chat` : ""
    $: if (url) makeQr(url)
    function makeQr(text: string) {
        const qr = qrcode(0, "M")
        qr.addData(text)
        qr.make()
        qrSvg = qr.createSvgTag({ scalable: true, margin: 3 })
    }

    // show the code by itself until there is someone to talk to
    $: qrVisible = showQr || (!stageConnected && !hasMessages)

    // ----- floating window: drag it by the title bar, it remembers where you left it -----
    const POSITION_KEY = "chatPanelPosition"
    let panel: HTMLElement | undefined
    let position: { x: number; y: number } | null = null
    let dragging: { dx: number; dy: number } | null = null

    function clamp(x: number, y: number) {
        const width = panel?.offsetWidth || 360
        const height = panel?.offsetHeight || 460
        // the top bar (and the Windows menu bar above it) stays in front, so the window stops below it
        const top = Math.max(0, document.querySelector(".top")?.getBoundingClientRect().bottom || 0)
        return { x: Math.min(Math.max(0, x), Math.max(0, window.innerWidth - width)), y: Math.min(Math.max(top, y), Math.max(top, window.innerHeight - height)) }
    }

    // first shown: where it was left last time, or just above the chat button
    function place(node: HTMLElement) {
        panel = node
        // note where the button is, then move to the top of the page so nothing (like the round + button) can sit over it
        const anchor = node.parentElement?.getBoundingClientRect()
        document.body.appendChild(node)
        let saved: { x: number; y: number } | null = null
        try {
            saved = JSON.parse(localStorage.getItem(POSITION_KEY) || "null")
        } catch (err) {
            saved = null
        }

        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
            position = clamp(saved.x, saved.y)
        } else {
            position = anchor ? clamp(anchor.right - node.offsetWidth, anchor.top - node.offsetHeight - 4) : clamp(window.innerWidth, window.innerHeight)
        }
        return {
            destroy() {
                panel = undefined
                // it was moved out of the bottom row, so it has to remove itself when that row goes away
                node.remove()
            }
        }
    }

    function startDrag(e: PointerEvent) {
        if (e.button !== 0 || !position || (e.target as HTMLElement).closest("button")) return
        dragging = { dx: e.clientX - position.x, dy: e.clientY - position.y }
        try {
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        } catch (err) {
            // keeps following the mouse over the header either way
        }
    }

    function moveDrag(e: PointerEvent) {
        if (dragging) position = clamp(e.clientX - dragging.dx, e.clientY - dragging.dy)
    }

    function endDrag() {
        if (!dragging) return
        dragging = null
        try {
            localStorage.setItem(POSITION_KEY, JSON.stringify(position))
        } catch (err) {
            // not remembering the spot is fine
        }
    }

    // keep it on screen if the window gets smaller
    function keepOnScreen() {
        if (position) position = clamp(position.x, position.y)
    }

    // the bottom row is only there on some pages, so the panel closes with it
    onDestroy(() => chatOpen.set(false))

    // reopening starts on the conversation, not the QR code
    $: if (!$chatOpen) showQr = false
</script>

<svelte:window on:keydown={(e) => $chatOpen && e.key === "Escape" && toggleChat()} on:resize={keepOnScreen} />

<!-- Incoming message pill sliding out to the left of the closed bubble (matching AI SmartAction) -->
{#if !$chatOpen && $chatToast}
    <div class="chat-toast" transition:fly={{ y: 20, duration: 200 }} on:click={toggleChat} role="button" tabindex="0" on:keydown={(e) => e.key === "Enter" && toggleChat()}>
        <div class="toast-content">
            <div class="toast-body">
                <span class="sender">{$chatToast.sender}:</span>
                <span class="toast-text">{$chatToast.text}</span>
            </div>
            {#if $chatToast.options?.length && !$chatToast.response}
                <div class="toast-options" on:click|stopPropagation role="presentation">
                    {#each $chatToast.options as opt}
                        <MaterialButton variant="outlined" style="padding: 4px 12px;border-radius: 999px;" on:click={() => $chatToast && respondToChatMessage($chatToast.id, opt)}>
                            {opt}
                        </MaterialButton>
                    {/each}
                </div>
            {/if}
        </div>
    </div>
{/if}

<!-- the button that opens it is in the bottom tab row (Drawer.svelte) -->
{#if $chatOpen}
    <div class="chat-widget" class:placed={!!position} class:dragging style={position ? `left: ${position.x}px; top: ${position.y}px;` : ""} use:place>
        <div class="modal-view" transition:fade={{ duration: 100 }}>
            <div class="card-header" on:pointerdown={startDrag} on:pointermove={moveDrag} on:pointerup={endDrag} on:pointercancel={endDrag} role="presentation">
                <div class="header-title">
                    <Icon id="message" size={1} white />
                    <span>{translateText("chat.chat")}</span>
                    <!-- {#if $chatMessages.length}<span class="count">{$chatMessages.length}</span>{/if} -->
                </div>

                <div class="header-actions">
                    <MaterialButton icon="qr_code" iconSize={1.2} style="padding: 8px;" on:click={() => (showQr = !qrVisible)} />
                    <MaterialButton class="popup-close" icon="close" iconSize={1.2} title="actions.close" style="padding: 8px;" on:click={toggleChat} />
                </div>
            </div>

            {#if qrVisible}
                <div class="qr-panel">
                    {#if serverOff}
                        <p>The Stage server is turned off. Turn it on in Settings, under Connections.</p>
                    {:else if url}
                        <div class="qr-code">{@html qrSvg}</div>
                        <p>Scan with a phone or tablet on the same network to chat and see the words.</p>
                        <p class="qr-url">{url}</p>
                    {:else}
                        <p>Connect this computer to a network to chat with a phone.</p>
                    {/if}
                </div>
            {:else}
                <ChatView messages={sharedMessages} autoFocus on:send={(e) => sendOutgoingChatMessage(e.detail)}>
                    <Center slot="empty" faded>
                        <!-- <p class="empty-text">No messages yet.</p> -->
                    </Center>

                    <svelte:fragment slot="message-extra" let:msg>
                        {#if msg.raw?.options?.length}
                            <div class="options-row">
                                {#each msg.raw.options as opt}
                                    {@const isSelected = msg.raw.response?.value === opt}
                                    <MaterialButton variant={isSelected ? "contained" : "outlined"} isActive={isSelected} disabled={!!msg.raw.response && !isSelected} style="padding: 5px 12px;pointer-events: {msg.raw.response ? 'none' : 'auto'};" on:click={() => respondToChatMessage(msg.id, opt)}>
                                        {opt}
                                    </MaterialButton>
                                {/each}
                            </div>
                        {/if}
                    </svelte:fragment>
                </ChatView>
            {/if}
        </div>
</div>
{/if}

<style>
    .qr-panel {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 14px;
        text-align: center;
        overflow-x: hidden;
        overflow-y: auto;
        box-sizing: border-box;
        width: 100%;
    }

    .qr-panel p {
        max-width: 100%;
        white-space: normal;
    }

    .qr-code {
        width: 200px;
        height: 200px;
        flex-shrink: 0;
    }

    .qr-url {
        font-size: 0.85em;
        opacity: 0.6;
        user-select: text;
    }

    /* a floating window: placed above the chat button the first time, then wherever you drag it */
    .chat-widget {
        --chat-width: 360px;
        --chat-height: 460px;

        position: fixed;
        visibility: hidden; /* until it has been placed, so it never flashes in the corner */
        z-index: 5000;
        width: var(--chat-width);
        height: var(--chat-height);
        max-width: 90vw;
        max-height: 75vh;

        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 16px;
        box-shadow: 0 8px 28px rgb(0 0 0 / 0.45);
        overflow: hidden;
    }
    .chat-widget.placed {
        visibility: visible;
    }
    .chat-widget.dragging {
        box-shadow: 0 12px 36px rgb(0 0 0 / 0.55);
        user-select: none;
    }

    .chat-toast {
        position: absolute;
        bottom: calc(100% + 4px);
        inset-inline-end: 0;
        z-index: 4998;
        width: max-content;
        max-width: min(320px, 90vw);
        background-color: var(--primary-darker);
        color: var(--text);
        border: 1.5px solid var(--secondary);
        border-radius: 50px;
        cursor: pointer;
        filter: drop-shadow(0 8px 25px rgba(0, 0, 0, 0.5));
    }

    .toast-content {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
    }

    .toast-body {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow: hidden;
    }

    .toast-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .toast-options {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
    }

    .modal-view {
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .card-header {
        cursor: grab;
        touch-action: none;
        padding: 5px 10px 5px 15px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid var(--primary-lighter);
        background-color: var(--primary-darkest);
    }

    .chat-widget.dragging .card-header {
        cursor: grabbing;
    }

    .header-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        font-size: 0.95em;
    }

    /* .count {
        font-size: 0.78em;
        opacity: 0.7;
        background-color: var(--primary);
        padding: 1px 6px;
        border-radius: 999px;
    } */

    .header-actions {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .sender {
        font-weight: 600;
    }

    .options-row {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
        margin-top: 5px;
    }
</style>

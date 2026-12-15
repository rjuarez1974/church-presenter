<script lang="ts">
    import qrcode from "qrcode-generator"
    import { fade, fly } from "svelte/transition"
    import { Main } from "../../../types/IPC/Main"
    import { requestMain } from "../../IPC/main"
    import { ai, connections, disabledServers, ports } from "../../stores"
    import { translateText } from "../../utils/language"
    import { chatMessages, chatOpen, chatToast, dismissChatToast, markAllChatRead, respondToChatMessage, sendOutgoingChatMessage } from "./chat"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Center from "../system/Center.svelte"
    import ChatView from "./ChatView.svelte"

    $: unreadCount = $chatMessages.filter((m) => !m.read && m.direction === "incoming").length
    $: hasMessages = $chatMessages.length > 0
    $: stageConnected = Object.keys($connections.STAGE || {}).length > 0
    $: aiOffset = Boolean($ai.enabled)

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

    function toggleChat() {
        showQr = false

        chatOpen.update((v) => {
            const next = !v
            if (next) {
                markAllChatRead()
                dismissChatToast()
            }
            return next
        })
    }
</script>

<svelte:window on:keydown={(e) => $chatOpen && e.key === "Escape" && toggleChat()} />

<!-- Incoming message pill sliding out to the left of the closed bubble (matching AI SmartAction) -->
{#if !$chatOpen && $chatToast}
    <div class="chat-toast" class:ai-offset={aiOffset} transition:fly={{ x: 45 + 62 / 2, duration: 200 }} on:click={toggleChat} role="button" tabindex="0" on:keydown={(e) => e.key === "Enter" && toggleChat()}>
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

<div class="chat-widget {$chatOpen ? 'is-open' : 'is-closed'}" class:ai-offset={aiOffset}>
    {#if !$chatOpen}
        <button class="chat-fab" on:click={toggleChat} data-title={translateText("main.open: <b>chat.chat</b>")}>
            <Icon id="message" size={1.35} white />
            {#if unreadCount > 0}
                <span class="badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
            {/if}
        </button>
    {:else}
        <div class="modal-view" transition:fade={{ duration: 100 }}>
            <div class="card-header">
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
    {/if}
</div>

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

    .chat-widget {
        position: fixed;
        z-index: 5000;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        box-shadow: 0 8px 28px rgb(0 0 0 / 0.45);
        overflow: hidden;
        transition:
            top 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            left 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            right 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            bottom 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            width 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            height 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            border-radius 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .chat-widget.is-closed {
        bottom: 45px;
        right: 45px;
        width: 62px;
        height: 62px;
        border-radius: 50%;
        transform: translate(0, 0);
        overflow: visible;
    }

    .chat-widget.is-closed.ai-offset {
        right: 120px;
    }

    .chat-widget.is-open {
        bottom: 45px;
        right: 45px;
        width: 360px;
        height: 460px;
        max-width: 90vw;
        max-height: 75vh;
        border-radius: 16px;
        transform: translate(0, 0);
    }

    .chat-widget.is-open.ai-offset {
        right: 120px;
    }

    .chat-fab {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: var(--text);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.12s ease;
    }

    .chat-fab:hover {
        transform: scale(1.06);
    }

    .badge {
        position: absolute;
        top: -2px;
        right: -2px;
        min-width: 20px;
        height: 20px;
        padding: 0 5px;
        border-radius: 999px;
        background-color: var(--secondary);
        color: var(--secondary-text, #fff);
        font-size: 0.75em;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .chat-toast {
        position: fixed;
        right: calc(45px + (62px / 2));
        bottom: calc(45px + (62px / 2));
        transform: translateY(50%);
        z-index: 4998;
        max-width: 60vw;
        background-color: var(--primary-darker);
        color: var(--text);
        border: 1.5px solid var(--secondary);
        border-radius: 50px;
        cursor: pointer;
        filter: drop-shadow(0 8px 25px rgba(0, 0, 0, 0.5));
    }

    .chat-toast.ai-offset {
        right: calc(120px + (62px / 2));
    }

    .toast-content {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        margin-right: calc((62px / 2) - 4px);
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
        padding: 5px 10px 5px 15px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid var(--primary-lighter);
        background-color: var(--primary-darkest);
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

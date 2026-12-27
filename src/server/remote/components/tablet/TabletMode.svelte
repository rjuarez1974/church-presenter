<script lang="ts">
    import TabletLeft from "./layout/TabletLeft.svelte"
    import TabletCenter from "./layout/TabletCenter.svelte"
    import TabletRight from "./layout/TabletRight.svelte"
    import TabletDrawer from "./layout/TabletDrawer.svelte"
    import Resizeable from "./layout/drawer/Resizeable.svelte"
    import { drawer } from "../../util/stores"
    import ScreenButtons from "../ScreenButtons.svelte"

    // FULLSCREEN
    let isFullscreen: boolean = false

    let buttonsHeight = 0

    $: drawerHeight = $drawer.height ?? 300
</script>

<div class="column">
    <div class="screenBar" bind:clientHeight={buttonsHeight}>
        <ScreenButtons />
    </div>

    <div class="row" style="height: calc(100% - {drawerHeight + buttonsHeight}px);">
        {#if !isFullscreen}
            <Resizeable id="leftPanelTablet">
                <div class="left">
                    <TabletLeft />
                </div>
            </Resizeable>
        {/if}

        <div class="center">
            <TabletCenter />
        </div>

        {#if !isFullscreen}
            <Resizeable id="rightPanelTablet" side="right">
                <div class="right">
                    <TabletRight />
                </div>
            </Resizeable>
        {/if}
    </div>

    <TabletDrawer />
</div>

<style>
    .column {
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
        overflow: hidden;
        position: relative;
        background-color: var(--primary);
    }

    .screenBar {
        flex: none;
        width: 100%;
        max-width: 520px;
        margin: 0 auto;
    }

    .row {
        display: flex;
        flex: none;
        overflow: hidden;
        will-change: height;
    }

    .left,
    .right {
        display: flex;
        flex-direction: column;
        overflow: hidden;
        height: 100%;
    }

    .center {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        min-width: 0;
    }
</style>

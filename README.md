# Lume

**Zen, made better — and it sleeps.**

A [Sine](https://github.com/CosmoCreeper/Sine) mod for Zen Browser: Zia's look, with the tab sleeper folded in.

[Install](#install) · [Container Rim](#container-rim) · [The sleeper](#the-sleeper) · [Settings](#settings) · [Good to know](#good-to-know) · [Credits](#credits)

<p><img src="https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/hero.webp" width="800" alt="Zen with Lume: nemini.ai with the toolbar in the page's own near-black, and a sidebar with four essentials, tabs marked in their containers' colours and two tabs asleep"></p>

## Install

1. Install [Sine](https://github.com/CosmoCreeper/Sine).
2. In Zen, open **Settings → Sine Mods**, and in Sine's settings turn on **installing JS from unofficial sources**.
3. Paste `Wayfinder24/lume` into the box under the marketplace, then restart Zen.

Lume works with all three of Zen's layouts: **Sidebar and Top Toolbar**, **Only Sidebar** and **Collapsed Sidebar**. If Lume doesn't load, open `about:support` and click **Clear startup cache**.

## What Lume is

Two mods that used to live apart, folded into one: the look of [Zia](https://github.com/z1n-k/zia) and the tab sleeper that unloads what you aren't using. One settings page, in the **⋯** menu. One thing to keep up with Zen.

## Container Rim

Tabs and essentials in a [container](https://support.mozilla.org/kb/containers) are marked in its colour. There are four styles:

- **Wash and edge mark** (the default): a soft wash of the colour, with a short mark at the tab's edge, or at the foot of an essential.
- **Wash and outline**: the same wash, with an outline in place of the mark.
- **Edge mark only**: the mark on its own.
- **Outline**: the outline on its own.

If you'd rather have none of it, turn **Container Rim** off and you're back to Zen's own thin line, at the top here:

<p><img src="https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/container-rim.webp" width="290" alt="The same essentials and tabs five times, from top to bottom: Zen Default, Wash and edge mark, Wash and outline, Edge mark only, Outline"></p>

**Split essentials.** Each half of a split essential tile keeps its own site's container, even while the split is closed. Here Figma is in Work and Spotify in Personal:

<p><img src="https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/container-rim-split.webp" width="580" alt="Four essentials. The last is a split tile: its Figma half is orange, its Spotify half blue"></p>

**Sleeping tabs.** A sleeping tab keeps its colour, fainter, for as long as unloaded tabs are dimmed (they are by default). Notion and Slack are both in Work, and Slack is asleep:

<p><img src="https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/container-rim-sleep.webp" width="290" alt="A sidebar where the Notion and Slack tabs are both orange. Slack is asleep, and its orange is much fainter"></p>

**A space's own container.** If a space opens its new tabs in a container, you can leave the tabs in that container unmarked. Essentials keep theirs.

## The sleeper

Lume unloads tabs you aren't using, across every Zen workspace, through the browser's own discard pipeline. Nothing extra runs in the page, there is no build step at runtime, and turning the mod off in Sine leaves the tabs loaded.

<p><img src="https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/tab-sleeper.webp" width="770" alt="The Tab Sleeper menu open on a protected Notion tab, which has an amber dot on its icon, with nemini.ai open. Two other tabs in the sidebar are asleep, grey and faint"></p>

- **Oldest first, background workspaces first.** Every sweep (60 seconds by default), idle tabs in the workspace you're in (30 minutes) and in the others (10 minutes) become eligible; the longest-idle goes first.
- **Keeps a floor.** At least 5 loaded regular tabs stay loaded across all workspaces by default. Essentials, pinned tabs, placeholders and Glance tabs don't count toward it, so they can't starve real working tabs.
- **Zen-aware protections.** Essentials, pinned tabs, split views and multi-selected tabs, Glance, placeholders, audible, picture-in-picture, sharing and WebRTC tabs, tabs with DevTools open, and private windows are left alone — each switchable.
- **Sleep-safe.** Idle timers shift with the clock across OS sleep or hibernation, so waking your laptop doesn't unload everything at once. A tab Zen declines to discard gets a 15-minute cooldown instead of being asked again every sweep.
- **Per-tab protection.** Right-click a tab → **Tab Sleeper → Protect Tab from Auto-Unload**. A small amber dot marks it, and it survives a restart.
- **Whitelist.** Domains that never sleep: `github.com, *.notion.so`.
- **Dimmed while asleep.** Unloaded tabs go grey and faint so they read as asleep at a glance.
- **Right-click controls.** The same **Tab Sleeper** menu carries a live status line, one-click whitelisting, a pause for this session, **Sweep Idle Tabs Now** and **Unload Other Tabs in Space**.

<details>
<summary>How it works</summary>

- **Sweep cycle:** every loaded tab across all Zen workspaces is inspected on each sweep (`gZenWorkspaces.allStoredTabs`, Zen Folders included).
- **Eviction order:** eligible tabs are unloaded background workspaces first, then oldest-idle first (LRU).
- **Optional loaded-tab cap:** **Maximum loaded regular tabs** (`0` = unlimited) trims the oldest eligible tabs even before their idle timeout expires, while still respecting every protection and the floor. With Zen's window sync, floor and cap apply per window for the pages that window holds.
- **Media grace period:** when audio, picture-in-picture, sharing or a WebRTC connection stops, the tab's idle timer restarts from that moment.
- **Atomic split views:** Zen unloads an entire split view when any pane is discarded, so a split is only unloaded when every loaded pane is eligible, its session state is flushed on all panes first, and the group won't drop below the floor.
- **Uncertain protection state:** if DevTools, WebRTC or dialog state cannot be determined, the sleeper keeps the tab loaded while the corresponding protection is enabled. Force discard still opts out of the dialog check.
- **Always protected:** the selected tab, anything visible on screen in the active split view or Glance, already-unloaded or loading tabs, tabs marked not discardable, Zen placeholders, and internal or unsupported URLs (`about:`, `chrome:`, `moz-extension:`, `view-source:`, `file:`, `data:`, `blob:`, `javascript:`).
- **Force discard** (off by default) overrides Firefox's open-dialog block — dismissing open dialogs, and possibly losing unsaved work. It does not bypass `beforeunload` refusals.
- **Window sync:** with Zen's window sync, protecting a tab in one window protects it in every synced window. **Protect tabs synced across multiple windows** is an opt-in workaround for [zen-browser/desktop#17633](https://github.com/zen-browser/desktop/issues/17633), off by default.
- Neither the floor nor the cap constrains Firefox's own low-memory tab unloader, which can still unload tabs under memory pressure and doesn't honour the per-tab protection or the whitelist.

</details>

## Settings

Open **Lume Settings** from the **⋯** menu, or find them under Lume in Sine. Almost everything can be switched off.

<details>
<summary>Container Rim settings and their defaults</summary>

| Setting | Default |
| --- | --- |
| Container Rim: tabs in a container are marked in its colour | On |
| Container Rim style (Wash and edge mark, Wash and outline, Edge mark only, Outline) | Wash and edge mark |
| Container Rim leaves out tabs in their space's own container | Off |

</details>

<details>
<summary>Tab sleeper settings and their defaults</summary>

| Setting | Default |
| --- | --- |
| Tab sleeper (the whole feature) | On |
| **Timers & limits** | — |
| Active workspace idle timeout (minutes, 0 = disabled) | 30 |
| Unload tabs in background workspaces | On |
| Background workspace idle timeout (minutes, 0 = disabled) | 10 |
| Sweep interval (seconds) | 60 |
| Minimum loaded regular tabs to keep | 5 |
| Maximum loaded regular tabs before trimming oldest (0 = unlimited) | 0 |
| **Protections** | — |
| Protect Essentials | On |
| Protect pinned tabs | On |
| Protect split-view and multi-selected tabs | On |
| Protect audible, picture-in-picture, sharing, and WebRTC tabs | On |
| Protect tabs with DevTools open | On |
| Protect tabs synced across multiple windows (workaround for Zen #17633) | Off |
| Do not auto-unload tabs in Private Browsing windows | On |
| Remember per-tab protection across browser restarts | On |
| **Exceptions & appearance** | — |
| Domain whitelist | (empty) |
| Dim and desaturate unloaded tabs | On |
| **Advanced** | — |
| Force discard tabs with open dialogs (may lose unsaved work) | Off |
| Log sweep decisions to the Browser Console | Off |

</details>

## Good to know

- Lume is tested on macOS, Windows and Linux, and looks its best in dark mode.
- Other mods may conflict. If something looks off, turn them off and add them back one at a time.
- **Rename downloads with AI** is off by default. Turned on, it sends the AI service you chose the finished file's name and site, the title and address of the page it came from (with the search words, if that's a search), and a small copy if it's a picture. Downloads from private windows are never sent. Your API key is kept with your Firefox passwords, and syncs with them if you sync those.

<details>
<summary>Animations not moving?</summary>

Lume follows your system's reduced motion setting. To let Zen animate anyway, add a **Number** setting named `ui.prefersReducedMotion` in `about:config`, set it to `0` and restart Zen.

</details>

## Credits

Lume is built on [Zia](https://github.com/z1n-k/zia) by z1n-k (MIT) — the look, the settings page, and most of what you see. The tab sleeper came from [zen-tab-sleeper](https://github.com/Wayfinder24/zen-tab-sleeper) by Wayfinder24.

Lume is MIT-licensed. See [LICENSE](LICENSE). The tab sleeper's own files (`src/js/28v`, `28w` and `src/css/33`) are [MPL-2.0](https://mozilla.org/MPL/2.0/), as they were in zen-tab-sleeper.

> **AI disclosure:** AI was used to assist in creating this mod, including its code, tests, and documentation.

# Security policy

Lume is a Sine mod: it runs as JavaScript inside Zen Browser, with the browser's own privileges. A problem in Lume is a problem in the browser it runs in.

## Reporting a vulnerability

Privately, through GitHub: open the **Security** tab and choose **Report a vulnerability**. Please don't open a public issue for anything that lets a page, a tab or a crafted input do more than it should.

A report is most useful with: what happened, how to make it happen again, the Lume version you are on (its release tag, or theme.json), your Zen version and your OS.

## What is in scope

- Anything that lets text Lume reads — a page's title or address, a space's name or icon, a bookmark, a folder's name — inject markup or code, or reach the settings page's or the browser's privileges.
- Anything that leaks a key. AI renaming uses your own Gemini or OpenRouter key: where it is stored, where it is sent, and whether it can appear in an error message or a log.
- The build. lume.uc.js and chrome.css are built from src/; a build that does not match what src/ says.
- The release. The publish workflow tags on merge from theme.json, and takes the release notes from CHANGELOG.md.

## What is not

- Zen Browser itself, and [Zia](https://github.com/z1n-k/zia), the mod Lume was forked from — report those where they live.
- OpenRouter and Google, the AI providers AI renaming talks to.
- The Sine store.

## Supported versions

The newest release. Lume is one line: whatever the latest tag is.

## What to expect

One maintainer, best effort, no bounty. You will get an answer, and a fix gets a line in the changelog. Say in your report if you would like the credit under another name, or none.

# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by
[SignPath Foundation](https://signpath.org/).

**Status:** the project is applying to SignPath Foundation. No release is signed yet; Windows releases will be once the
application is accepted, and this page will say from which version. The Linux file is not part of it.

## What gets signed

Only `TotKProgressMap.exe`, built from this repository by its
[release workflow](../.github/workflows/release.yml) on GitHub Actions, never a file built on someone's own computer.
The libraries inside the exe come from their own projects, at the versions in [`constraints.txt`](../constraints.txt),
and are not signed as this project's.

## Team roles

- Committer and reviewer: [phatnguyen-v1](https://github.com/phatnguyen-v1). Changes by anyone else come in as pull
  requests and are reviewed before they are merged.
- Approver: [phatnguyen-v1](https://github.com/phatnguyen-v1). Every release needs a manual approval before it is
  signed.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or
the person installing or operating it, except for the two connections below. It has no accounts, no ads and no
analytics, and never sends your saves, game files or settings to anyone.

- **Update check (GitHub):** when it starts and every 12 hours, the app asks `api.github.com` for the latest release's
  version. The request has the app's name and version in it, nothing about you or your game. Turn it off in **⚙** →
  *Updates*. ([GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement))
- **Map library (Cloudflare):** the page loads [Leaflet](https://leafletjs.com/), which draws the map, from
  `cdnjs.cloudflare.com`. ([Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/))

As with any connection, those services see your IP address.

The [live position](../README.md#live-position) asks TotK Recomp where Link is, on this PC only (`127.0.0.1`). Nothing
goes to the internet. Turn it off in **⚙** → *Live position*.

If you turn on the [phone view](../README.md#get-started), other devices on your own network can open the map,
with the live position. It is off until you turn it on, and nothing goes through the internet.

## Removing the app

The app has no installer. To remove it, close it, delete `TotKProgressMap.exe` and delete its data folder,
`%LOCALAPPDATA%\TotKProgressMap` (in [portable mode](../README.md#get-started) the data is next to
the exe).

## Reporting a problem

If a release looks wrong or your antivirus flags it, please [open an issue](https://github.com/phatnguyen-v1/totk-progress/issues)
with the version, the antivirus and the exact name it gave.

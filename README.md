<div align="center">

**IF YOU WANT TO DMCA, PLEASE MAKE AN ISSUE - I DO NOT CHECK MY EMAIL!**

# i love studying v7

the best lazylist ever!!!!

[Website](https://tinyurl.com/ilovestudyingv7) · [Discord](https://discord.gg/ils) · [Blog](https://padlet.com/captain_css/captaincss-s-blog-s024p8aza8r6htjata7e)

[![Stars](https://img.shields.io/github/stars/CaptainCSS/i-love-studying-v7?style=flat-square&label=stars)](https://github.com/CaptainCSS/i-love-studying-v7/stargazers)
[![Forks](https://img.shields.io/github/forks/CaptainCSS/i-love-studying-v7?style=flat-square&label=forks)](https://github.com/CaptainCSS/i-love-studying-v7/forks)
[![Watchers](https://img.shields.io/github/watchers/CaptainCSS/i-love-studying-v7?style=flat-square&label=watchers)](https://github.com/CaptainCSS/i-love-studying-v7/watchers)
[![Issues](https://img.shields.io/github/issues/CaptainCSS/i-love-studying-v7?style=flat-square&label=issues)](https://github.com/CaptainCSS/i-love-studying-v7/issues)
[![License](https://img.shields.io/github/license/CaptainCSS/i-love-studying-v7?style=flat-square&label=license)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/CaptainCSS/i-love-studying-v7?style=flat-square&label=last%20commit)](https://github.com/CaptainCSS/i-love-studying-v7/commits/main)

</div>

## What is this?

i love studying v7 is a study lazylist that looks like a Windows 7 desktop. It runs fully in your browser. There is nothing to install.

It has a desktop with icons, widgets on the right, a taskbar, and a Start menu. Windows can be moved, resized, minimized, maximized, and snapped to small screens. The browser (Internet Explorer) opens in its own window with tabs, an address bar, and back/forward buttons.

The main browser tabs are **Home**, **Games**, **Proxy**, and **Links**. The **Files** tab is off by default. You can turn it back on in **Settings → Preferences → Show old and unused apps that have since been removed**.

Built-in apps: Calculator, Notepad, Paint, Clock, Timer & Stopwatch, Calendar, Minesweeper, Task Manager, Command Prompt, Weather, Recycle Bin, and Settings.

Accounts let you log in, register, or continue as a guest. Logged-in users can set a display name and a profile picture in Settings.

The site loads its file list, game list, and link list from GitHub, so they stay current.

If you are on a school network, check your rules before using the proxy or the about:blank tools.

## Features

- **Desktop** - Icons, widgets (weather, analog clock, date, digital time, timer, CPU and RAM gauges, CPU graph), taskbar, Start menu, power menu, and a right-click desktop menu to add website or game icons.
- **Games** - Play games from many GitHub sources in a tab. Search, filter by source, and go fullscreen. The slop filter hides low quality games (off, on, or extreme). Duplicate games are hidden by default. You can favorite games, see recently played games, and download a game as one HTML file or a ZIP.
- **Proxy** - Open websites inside the page through ILS Prxy. Links and forms inside the proxy go back through the proxy. Back and forward buttons follow your proxy history, and you can open the current site in a new tab.
- **Links** - See all the links from i love studying v7. Reveal a link to copy or open it. The list loads from GitHub, with a local copy as a backup.
- **Files (optional tab)** - Browse and preview `.svg` files from the repo, download one file, copy a link, or pack all visible files into a ZIP. You can also change the source to another GitHub repo and branch, and add your own SVG files with the Add button or by dragging them onto the page.
- **Search shortcuts** - Press `/` in Files or Games to focus the search bar. Press `Esc` to clear it.
- **Accounts** - Log in or register with a username and password (at least 4 characters), or continue as a guest. Display name and profile picture are saved to your profile.
- **Connor Corner** - Open the Connor Corner game from the link at the bottom of the Games page.
- **Educational site** - Press `` ` `` (backtick) to show the NRNB educational site in fullscreen, and press `` ` `` again to come back. This does not open while you are typing in a field.
- **Drag and drop** - Drop `.svg` files anywhere on the page to add them locally (they show in the Files tab when it is on).

## Accounts

Accounts use Firebase Auth with username and password. A username is turned into `<username>@ils-account.invalid` for Auth. The profile (username, display name, avatar) is saved in Firebase Realtime Database under `users/{uid}`.

The database rules live in `database.rules.json`. They let a signed-in user read and write only their own profile. Publish these rules in the Firebase console before you deploy.

## Screenshots

Screenshots of the current desktop are not in the repo yet. The old images in `screenshots/` show an older design and are not used by this README.

## Files

- **index.html** - The main website: layout, tabs, games, proxy, links, proxy settings, Connor Corner, and the educational site switch.
- **os.css** - Styles for the desktop, windows, widgets, taskbar, Start menu, dialogs, accounts, and Settings.
- **os-core.js** - Shared helpers: saved preferences, weather, timer and stopwatch state, system stats, clocks.
- **os-wm.js** - Window manager: open, close, focus, drag, resize, maximize, minimize, taskbar sync.
- **os-shell.js** - Desktop icons, widgets, taskbar, Start menu, power menu, and desktop context menu.
- **os-auth.js** - Accounts: login gate, register, guest mode, profile editing.
- **os-apps1.js** - Calculator, Notepad, Paint, Clock, Timer & Stopwatch, Calendar.
- **os-apps2.js** - Minesweeper, Task Manager, Command Prompt, Weather, Recycle Bin, Settings.
- **database.rules.json** - Firebase Realtime Database rules for profiles.
- **assets/i love studying v7.html** - The original website; tons of links, games, and sources.
- **assets/about-blanker NEO.html** - Load any link inside `about:blank`, which lets you bypass some filters.
- **assets/ils-links.txt** - The list of links shown on the Links tab.
- **assets/user files/** - Proxy and game files, like about-blanker NEO, Cherri, Kite, Lucide, Lunar V2, Onyx, Refract, Rook, and StudyHub.
- **assets/user files/games/game_sources.json** - The game source list used by the Games tab.
- **educational-site/** - A copy of the NRNB educational site. The overlay loads its pages from jsDelivr.
- **random/connor corner.html** - The standalone Connor Corner game page.

## Run it

Clone the repo, then serve the folder with a local web server. For example:

```bash
git clone https://github.com/CaptainCSS/i-love-studying-v7.git
cd i-love-studying-v7
python -m http.server 8000
```

Then open `http://localhost:8000/`. Do not open `index.html` straight from disk: the file list, games, links, and proxy need `fetch`, and browsers block `fetch` on `file://` pages.

Or just visit the hosted site: [i-love-studying.web.app](https://i-love-studying.web.app)

## Acknowledgements (biggest to smallest):

**[@firemon303](https://discord.com/users/1171078180300394519)** - Providing the _entire_ proxy backend and helping me out with a lot of stuff!  
[@babygojo](https://discord.com/users/1557470551780630649) - While their work is no longer a part of the website, they helped us get started and were a big part of the community!

freebuff my goat 🤫

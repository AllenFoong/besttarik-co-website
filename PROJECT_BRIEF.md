# Best Tarik & Co website: project brief and status

Last updated: 24 Nov 2026, 21:50. Read this first in any new chat about this project.

## Working rules (more than one chat in this project)
- This brief is the **shared memory** between chats. Each chat runs in its own workspace and **cannot see the other chat's local files or unpushed work**. Only GitHub `main` and this brief are shared.
- Start of every chat: read this brief, then `git pull` the latest `main` before editing.
- End of every chat: push to `main`, then update this brief (what changed, what is still pending). Keep the **Session log** below short (one block per chat session).
- Don't edit the same section in two chats at the same time (e.g. both chats changed the hero caption font on 23 Nov and caused a merge conflict). If two chats are open, split the work by section.

## The brand
- **Best Tarik & Co**: teh tarik brand from Johor Bahru, Malaysia. Teh tarik poured over silky soy beancurd (taufufah).
- Five flavours: **Premium**, **Cham** (salted coffee cream), **Matcha**, **Taro**, **Jasmine Seasalt**.
- Instagram: @besttarik.co. Stalls: car-boot / cart pop-ups at Jalan Sri Pelangi and Johor Jaya, JB.
- Award: **TNCSEA Shining Business Award 2026, Shining Malaysian Beverage Innovation Excellence Award** (ceremony 16 Sep 2026, D Theatre, Hextar World, Petaling Jaya).
- The site is a **showcase and brand story, not an online shop**. English copy.

## Links
- Live site (GitHub Pages): https://allenfoong.github.io/besttarik-co-website/
- Source code: https://github.com/AllenFoong/besttarik-co-website (public, branch `main`)
- Claude artifacts: Version 3 (current) https://claude.ai/artifact/R4s2rhKtYnakDUmLg86X1W · Version 2 https://claude.ai/artifact/6HXa2eYihXQPsbMu1J4Zjw · Version 1 https://claude.ai/artifact/4eUiMH6weeHDNBqZxSCzbQ
- Full-site preview artifact (used for previews before pushing, 23 Nov): https://claude.ai/artifact/NU2ukeNo58haG65DDuqhKj
- Sheets: "HeroTea 视频拆解" https://claude.ai/artifact/E7fHUc8fyXsXPA1PQVtUR1 · "Hero 视频字幕" https://claude.ai/artifact/Lh1gphDyvEhZe7utckGdmF
- Reference sites: herotea.ca (hero video style), deltacafes.com/en (hero layout + manifesto band + condensed poster titles, since 23 Nov), getlayers "Brewns" and "Soda" templates (original inspiration)

## Design system (Version 3)
- Colours: brand orange `#FC8C27`, cream `#F5EBDD`, cream-2 `#EEDFCB`, tea brown `#382219`; peach `#F2D4BE` (hero text, manifesto band)
- Fonts: **Cormorant Garamond** (display; switched from Bodoni Moda on 23 Nov) + **Manrope** (body, uppercase letter-spaced labels). Exceptions:
  - Hero film chapter headlines (all five) use **Source Serif 4 (upright, not italic)** since 23 Nov (was Bodoni Moda Italic; Lora was briefly used for chapter 04). The rail card labels keep Manrope.
  - **Oswald** (400 + 600, condensed uppercase poster type, Delta style): the manifesto band title. Small connecting words are set at ~half size and lighter weight.
  - Drinks stage drink name uses **Inter 800** (matches the React Bits FoldText demo).
- Libraries (CDN): Three.js 0.160 (jsDelivr, importmap), GSAP 3.12.2 + ScrollTrigger (cdnjs), Google Fonts
- Static pages `index.html` + `story.html` + `milestone.html`, shared styles in `site.css` (moved out of index.html on 30 Nov). CSS and `src/*.js` are linked with `?v=…`: bump that number on all 3 pages after every CSS/JS change, or phones keep the cached old copy, `a/` assets. No build step. Local test needs a Range-capable server: `python3 tools/rangeserve.py . 8000` Smooth scroll: **Lenis 1.3.29** (jsDelivr) via `src/smooth-scroll/smooth-scroll.js` on all 3 pages, desktop / mouse only (phones keep native scrolling, off with reduced motion), synced to GSAP ScrollTrigger, nav anchors offset by the header, paused while the menu is open.

## Page structure (Version 3, top to bottom)
1. **Hero film** (Delta Cafés-style layout since 23 Nov): 38.7 s muted loop `a/hero-16x9.mp4` on every screen. The hero is always the **full viewport height** (`100svh`, min 520 px) at every width; narrower screens just crop the sides of the film. (A 30 px peek of the next section was tried and removed at the user's request.)
   - Bottom-left: small uppercase subtitle + big headline (Source Serif 4, upright; size `clamp(2.2rem, 8.5vw, 4.8rem)`, reduced on 23 Nov), sitting just above the chapter rail. No CTA button (the "Our Five Flavours" pill + arrow were removed on 23 Nov at the user's request).
   - Bottom: scrolling rail of 5 chapter cards, each with a progress line; the playing card lights up and the rail follows it; tap a card to jump to that chapter. Thumbnails `a/ch-1..5.webp` shown at **98 × 62 px** (files 294×186): frames at 0.3 s, 10.5 s (crown splash), 18.5 s (milk swirl), 22.6 s, 29.3 s.
   - Phone header: dark "JB" place pill (to `#find`) left, logo centred (cup above wordmark), dark MENU pill right. Desktop header unchanged. Header turns cream when scrolled.
   - Chapters: 0 s Bold black tea / SELECTED TEA LEAVES · 7.5 s Pulled, not stirred / THE ART OF TARIK · 14 s Silky, never too sweet / MILK MEETS HOT TEA · 22 s Handmade taufufah / SILKY SOY BEANCURD · 28.7 s Five flavours, one pull / PREMIUM · CHAM · MATCHA · TARO · JASMINE SEASALT
2. **Manifesto band** (`#manifesto`, live since 24 Nov, commit `d9b1b4f`): Delta-style brand statement between the film and Drinks. Tea-brown band, everything centred, peach text. Oswald title in 4 lines `PULLED ᵇʸ HAND, / POURED ᵒᵛᵉʳ / SILKY / TAUFUFAH` (small words top-aligned, like Delta's "THAT"). Peach pill "Our Story" + round arrow to `#story`. Body: "Best Tarik & Co is teh tarik from Johor Bahru. Every cup is pulled by hand, poured over silky soy beancurd and finished in one of five ways." Lines rise in one by one on scroll (GSAP; off with reduced motion).
   - Background since 30 Nov: **DriftWall** (React Bits-style, plain-JS port in `src/drift-wall/`): tilted 3D wall of our photos + film stills (`a/photo-*`, `a/ch-*`) drifting in columns, dimmed with a tea-brown overlay and a dark radial scrim behind the text; desktop pointer parallax + the tile under the pointer lifts in full colour; 6 columns desktop / 4 on phones; pauses off-screen. Title capped at 6rem on desktop (was 7.6rem).
3. **Drinks** (`#drinks`): Version 1's 3D cup stage (Three.js lathe cup wrapped in real photos, floating ingredients, milk bubbles). Left title "Five Ways" (orange "Five"), unchanged: the Oswald "THE FIVE WAYS" version was previewed on 23 Nov but never pushed. Flavour cards and arrows removed on 23 Nov. The bottom-right title shows the current drink name in two lines (e.g. Cham / Teh Tarik) with React Bits **FoldText** (paper fold, hinge top, plain-JS port in `src/fold-text/`; **Inter 800**, letter-spacing -0.02em), folding to the next name on every switch. Auto-advances every ~2.5 s, 4.5 s safety unlock. On phones the name sits centred under the cup.
3b. **Barrage band** (`.loops`, two **CurvedLoop** lines, plain-JS port in `src/curved-loop/`; drag to fling, speeds up with scrolling). **Desktop (since 1 Dec): two crossed ribbons** on the seam between Drinks and The Story of Tarik: a tea-brown ribbon (peach text: Pulled by hand ✦ Silky taufufah ✦ Made in Johor Bahru ✦ One cup at a time) at -3.2° over an orange ribbon (tea text: the five flavours) at +3.2°, Oswald uppercase, straight lines, height 0 so nothing below moves. **Phones (since 1 Dec):** the same crossed ribbons, 52px tall, tilted -4° / +4°, crossing at the centre of the screen. The user first wanted customer comments ("so smooth"…); **only real comments may go here**, never invented ones; still waiting for real ones.
4. **Our Story teaser** (`#story`, since 30 Nov, Delta "The journey of coffee" style): full-height stall photo (`photo-booth-johor-jaya.webp`) under a dark overlay, title `THE STORY OF TARIK` built with **MaskedHeading** (React Bits-style, plain-JS port in `src/masked-heading/`; Oswald 700): the hero film `a/hero-16x9.mp4` plays inside the letters with slow drift + pointer parallax, thin peach outline, letters rise in on scroll (GSAP); video pauses off-screen, 4 round outline chips, animated since 30 Nov: pop up in turn, rings draw on, icons sketch in, then an orbiting dot and a gentle float (Born in Johor, Why taufufah, The first stall, Made by hand) linking to `story.html#born|taufufah|first-stall|made-by-hand`, and the peach "Our Story" pill + arrow to `story.html`. The full story (Familiar, yet unexpected + 4 rows) now lives on **`story.html`**; menu 02 and desktop nav "Our Story" open that page.
5. **Brand Highlights** (`#highlights`, editorial journal since 30 Nov; the old DepthCarousel version was removed at the user's request): "Up close." in **Instrument Serif** (orange italic "close."), warm gradient + fine grain background, one orange rule, and a **Delta-style line-art frame** (`a/pattern-side.svg`, original drawing: stall-awning arch, cup with steam, the pull from jug to cup, tea branch, target circles, sun, zigzag band; left copy + mirrored right copy, 34% opacity, fading toward the centre; 16% on phones; inlined as an SVG `<symbol id="jrPat">` and **drawn line by line as you scroll** into the section, GSAP scrub from "top 85%" to "center 45%", fully drawn with reduced motion); photos shown with **Stack** (React Bits-style, plain-JS port with its own spring engine in `src/stack/stack.js`; fan layout, 4 visible, 340–420px wide on desktop, up to 360px on phones): drag or flick the top photo away and it tucks in at the back, autoplay every 5 s (pauses on hover, while dragging, off-screen); the text panel follows the top photo; right panel with orange-ruled uppercase category, Instrument Serif title, date/place line (only where the description states them), body, an outlined **2026** year only on the two TNCSEA 2026 award items, and a small "01 / 10 · Swipe/Drag to explore" line. **No arrow buttons, no progress bar** (user asked). Right arrow / Enter on the focused stack also sends the top photo back. Staggered GSAP text change. Phones: heading, photo, text. Data in `window.BT_HIGHLIGHTS` (10 real photos + copy).
5c. **Private Events & Partnerships** (`#events`, 3 Dec, just before Find Us; nav "Events", menu 04 "Private Events", Find Us 05, Milestones 06 on all pages). Concept "the pull comes to you": orange poster section with grain; Oswald "BRING THE PULL" + Instrument Serif italic line that rolls through "to your office. / launch. / wedding. / market. / brand."; original pull illustration (8 Dec redraw: a tipped mug pouring an outlined caramel stream with a flowing highlight into a frothy glass of teh tarik on a saucer, bobbing splash drops, rising steam; lines draw and fills fade in on scroll); the enquiry form is a cream **ticket** (dashed stub "Event enquiry · No. 001", underline inputs with an orange focus sweep, a **custom "Type of enquiry" dropdown** (tea-brown panel with a little pointer, numbered 01–05 options, orange highlight, tick on the chosen one, staggered open; full keyboard support; value kept in a hidden `type` input), a **custom date picker** (same tea-brown panel, Oswald month title, round prev/next, past days disabled, today dot, orange selected day, Clear; arrow keys / PageUp / PageDown / Esc; value in a hidden `date` input as YYYY-MM-DD), dark pill button with orange fill on hover) with a rotating round **stamp** (BEST TARIK & CO ✦ PRIVATE EVENTS) that thumps and shows a tick on send. No invented clients or prices. **Send = printer animation** (3 Dec): a dark printer bar with a blinking LED drops onto the ticket, the ticket slides up into the slot, then a monospace **receipt** with a zigzag torn edge glides out of the slot (smooth easing, transform only; lines fade in one by one) (name, company, type, date, guests, location, note, THANK YOU!), and the stamp lands with a tick. The receipt has the real chat button (WhatsApp prefilled once `WHATSAPP` is set in the script, e.g. 60123456789; until then the message is copied on click and the button opens the Instagram DM `ig.me/m/besttarik.co`) and an "Edit enquiry" link back to the form. Reduced motion: receipt shows at once. Visible "To add" note until the number is added.
6. **Find Us**: Jalan Sri Pelangi + day stall photo.

## How the hero film was made
- 5 clips generated in **MuleRun with Kling / Kling Omni** (10 s each, 720p, multi-shot prompts, orange studio background, no people/hands/text). Clip 3 was regenerated so milk turns the tea milk-tea coloured with white steam.
- Edited: trimmed and joined with 0.5 s cross-fades. Downloadable master: `BestTarik-hero-video-720p.mp4` (CRF 17).
- **9:16 version (made 23 Nov, not used on the site)**: 5 new native 9:16 Kling clips. MuleRun notes: upload is always a **start frame** (no reference images); Kling V3 Omni takes its aspect ratio from the start frame; only Kling V3 has a ratio picker. Cut to the same chapter timings as the 16:9 film (38.7 s). Files were kept in that chat's workspace only (web copy 720×1280, master 1080×1920), **not in the repo**: if needed again, re-export from the 5 MuleRun results (`result_01..05.mp4`). Not on the site because the user chose Delta's approach (one 16:9 film, sides cropped). Possible use: IG/TikTok.

## Photos
- Real photos came from IG screenshots: cropped (IG UI removed, "we're open" text inpainted), upscaled x4 with Real-ESRGAN (`tools/upscale_photos.py`), web copies are 1280 px WebP in `a/photo-*.webp`.
- "Made by hand" photo comes from a @jbcityguide collab post: confirm permission with the owner.

## Still to do / open questions
- Optional: "THE FIVE WAYS" in Oswald (previewed 23 Nov, not applied; ask the user before doing it).
- Fill every "To add" in `index.html`: opening hours, WhatsApp number, remaining milestones and dates (in `milestone.html`), story details for the first stall.
- Confirm the official award wording and which stall was actually the first. Founding year is unknown (needed if a "Since ____" headline is wanted).
- Optional: captioned 9:16 hero video for IG/TikTok; Cham/Taro/Jasmine cut-out cups for Highlights.

## Decisions made (don't undo without asking)
- Everything above Our Story is the HeroTea-style film + manifesto band + the 3D drink stage. V2's 3D hero, swipe cards and scroll-scrubbed pour were removed.
- Hero layout follows deltacafes.com: one 16:9 film on every screen, full viewport height, sides cropped on narrow screens. No separate 9:16 file on the site. No CTA button in the hero.
- Captions are HTML text over the video, not burned in.
- Earlier versions are kept unchanged (artifacts + `versions/v1`, `versions/v2` in the repo).

## Session log
- **23 Nov, chat "hero / Delta" (this brief's main author today)**: display font → Cormorant Garamond; hero rebuilt in Delta Cafés layout (pills header on phones, headline bottom-left, chapter rail with progress lines + 98×62 start-frame thumbnails, full-height, CTA removed); 9:16 Kling clips generated and edited but not used; "THE FIVE WAYS" Oswald title + manifesto band previewed; manifesto pushed on 24 Nov. Pushed commits: `78bac13`, `9077483`, `1d35ba2`, `4a544c7`, `d409847`.
- **Up to 23 Nov, chat "build / components" (the long original chat)**:
  - Earlier days: built V1, V2 and V3; edited the hero film from the 5 Kling clips; cropped and 4× upscaled the real photos; ported V1's 3D drink stage into V3.
  - 23 Nov:
    - Set up the GitHub repo with the first push, README, this brief and `.nojekyll`; GitHub Pages is on.
    - Brand Highlights: CircularCarousel → FlexCarousel (reverted) → **DepthCarousel**, laid out in two columns with a live text panel, the heading above both columns and 2-sentence photo descriptions.
    - Drinks: flavour cards and arrows removed; drink name shown with **FoldText** (Inter 800).
    - Hero captions: all five → **Source Serif 4 upright**, at a smaller size.
    - Hero chapter rail: on phones/tablets (<900 px) a trailing spacer lets every card, including 05, line up with the headline's left edge. Desktop is unchanged.
  - Kept the V3 artifact in sync after each change. Did **not** touch the manifesto band or THE FIVE WAYS.
  - Pushed commits: `4f3d848`, `9b52e83`, `8d3c810`, `e44a3ec`, `2fa7d36`, `2780ee5`, `c28d0a8`, `1b8aa5f`, `54be7b2`, `3d46593`, `d942281`, `064260a`, `4f2f9b7`, `2285cfb`, `a86ca88`, `a89374d`.
  - At close (16:05): `git pull` found nothing new on `main`; the "hero / Delta" chat's manifesto band and THE FIVE WAYS were **not on GitHub yet**.
- **Other chat, 23–24 Nov (iOS Safari)**: hero height fixes for Safari toolbars, ending at plain `100svh` (commits `04f4a47` … `9018f88`).
- **24 Nov, chat "hero / Delta"**: pulled latest `main` and added the **manifesto band** on top of it (commit `d9b1b4f`). THE FIVE WAYS Oswald title was not applied.

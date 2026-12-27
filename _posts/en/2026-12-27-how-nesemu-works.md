---
title: "How NesEmu works: an NES emulator in C++20 and SDL3"
seo_title: "How NesEmu works: an NES emulator in C++"
description: "An NES emulator in C++20 with SDL3: a console core with no window code, test ROMs, rewind, run-ahead, and 14 mappers."
lang: en
locale: en_US
ref: como-funciona-nesemu
date: 2026-12-27 09:00:00 -0600
permalink: /en/blog/how-nesemu-works/
image: /assets/img/blog/nesemu/og-en.png
tags: [C++, SDL3, Emulation, Testing]
repo: https://github.com/RafaelLeonTorres/EmuladorNes
---

[NesEmu](https://github.com/RafaelLeonTorres/EmuladorNes) is an NES emulator for Windows written in **C++20 with SDL3**. It opens a library of your games, saves states with thumbnails, **rewinds gameplay**, and works with an Xbox controller without any setup. It is a portfolio project, so rather than listing features, this post explains how it is built and why I made each decision. The most interesting part is the clock: the console has to advance at the pace of every memory access, or games look wrong. The app's interface is in Spanish.

> The repository ships no games: you need your own ROMs to use it. The screenshots and the video show CRIMSON REQUIEM, an original NES demo of mine.

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="NesEmu demo video" poster="{{ '/assets/video/nesemu.webp' | relative_url }}">
    <source src="{{ '/assets/video/nesemu.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/nesemu.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>A silent walkthrough: the library, the CRIMSON REQUIEM title screen and first level (a pit, some blocks, a turret, and a checkpoint), the pause menu, the save slots with thumbnails, and the emulation settings.</figcaption>
</figure>

## What it does

- **Game library:** it reads your folders, takes each cover by itself after 30 seconds of play, marks favorites, and searches by name. You can also drag a `.nes` file onto the window.
- **Ten save slots** with a thumbnail and date, quick save, cartridge battery saves (`.sav`), and an automatic state on exit so you can pick up where you left off.
- **Rewind, fast forward, slow motion**, and frame by frame, plus **Game Genie codes** entered with the keyboard or the controller.
- **Picture to taste:** integer or fit-to-window scaling, TV pixel aspect (8:7), filters, Scale2x and Scale3x, scanlines, a CRT mask, and `.pal` palettes.
- **Controls:** the Xbox controller works as soon as you plug it in, it takes two players and turbo buttons, and keys and buttons can be remapped.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/biblioteca.webp' | relative_url }}" alt="The NesEmu library with the CRIMSON REQUIEM cover, search, sorting, favorites and, at the bottom, the game's mapper and when it was last played." width="780" height="640" loading="lazy">
  <figcaption>The library: covers are taken while you play.</figcaption>
</figure>

## The console knows nothing about windows

The code is split in two. `src/core` is the console: the 6502 CPU, the PPU (graphics), the APU (sound), the cartridge and the mappers, using only the C++ standard library. `src/app` is the application, with SDL3 and Dear ImGui for the menus. The app feeds buttons to the core and gets back a picture and audio samples, nothing else.

That boundary pays for itself in testing. The same core runs headless, so it can run test ROMs, hash the picture to compare two builds, and check that saving and loading a state leaves everything exactly the same.

## The CPU drives the clock

On the real console, the graphics chip advances three dots for every CPU cycle, and many games rely on that: they change the scroll halfway down the screen to keep the status bar still, or wait for the first sprite to touch the background. So nothing here is emulated one whole instruction at a time: every CPU read or write moves the console forward one cycle.

```cpp
void Nes::beforeAccess() {
    cycle_++;
    ppu.tick();
    ppu.tick();
    apu.tick();
    if (cpuClocked_) mapper->cpuClock();
    if (audioOn) audio.push(apu.output());
}

void Nes::afterAccess() { ppu.tick(); }
```

Two dots before the access and one after, so the PPU is where it should be when the CPU reads or writes it. DMA stalls (copying sprites or fetching audio samples) take the same path.

## Rewinding in 20 MB

A save state weighs about 260 KB, almost all of it the picture. For rewind, one state every two frames is kept in memory **without the picture**: most games need about 20 KB, so 30 seconds of play fit in roughly 20 MB. Rewinding loads a state and runs one frame to draw it again; since each frame on screen goes back two frames of play, the game runs backward at double speed.

**Run-ahead** uses the same piece to cut input lag. Many games take a frame or two to react to a button, so the emulator runs those frames out of sight and muted, shows the result, and steps back.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/emulacion.webp' | relative_url }}" alt="The emulation settings tab: 4x fast forward, 50% slow motion, 30 seconds of rewind and run-ahead turned off." width="780" height="640" loading="lazy">
  <figcaption>Speeds, rewind, and run-ahead change without leaving the game.</figcaption>
</figure>

## States with thumbnails

Saving a state means walking through every part of the console and writing its fields; loading walks the same fields in the same order, with a single function for both. Each state carries the game's identifier, so it cannot be loaded into another game, and a damaged file is rejected without touching the current one.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/ranuras.webp' | relative_url }}" alt="The save state screen with three slots in use, each with a thumbnail and date, and seven empty ones." width="780" height="640" loading="lazy">
  <figcaption>Ten slots per game, each with a picture of the moment.</figcaption>
</figure>

## Mappers

Cartridges carried their own circuits to switch memory banks: the mappers. NesEmu supports 14 of them (0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 66, 69, 71, and 206). Each one is a class with the same interface. The oddities, such as the MMC5's own nametables or the FME-7's cycle counter, are optional hooks that the core only calls when the cartridge asks for them, so the others barely pay for them.

The MMC2, used by *Punch-Out!!*, shows how peculiar one can get: it swaps graphics banks when the PPU reads certain tiles, and the swap applies from the next read.

```cpp
u8 ppuRead(u16 addr) override {
    const u8 value = Mapper::ppuRead(addr);  // with the previous bank
    const u16 row = addr & 0x0FF8;
    const int half = (addr >> 12) & 1;
    if ((row == 0x0FD8 || row == 0x0FE8) && (half == 1 || mmc4_ || (addr & 7) == 0))
        latch_[half] = (row == 0x0FE8) ? 1 : 0;
    return value;
}
```

That brings one catch: the option that lifts the eight-sprites-per-line limit reads extra graphics, so it uses a read with no side effects to leave the latch alone.

## Faster without changing a pixel

The core gained about a third in speed by composing each line's sprites once, deciding first which kind of line is being drawn, recomputing the audio mix only when a channel changes, and building with `/Ob3`. Each change was accepted only if the picture and the WAV stayed identical over more than a thousand frames from five games. Today it runs about six times faster than the real console.

## Tests

The CPU is checked instruction by instruction against the `nestest` reference log (8,991 instructions). Then the community test ROMs run: 82 of 83 pass. The failing one, `6-MMC3_alt`, expects the behavior of another revision of the same chip, and both cannot pass at once. There are also unit tests for the app and for the mappers, the latter with hand-built ROMs where every bank carries its own number. And the menus are tested with a virtual controller: the app runs a few frames, presses buttons, and saves a screenshot.

## What I left out

No PAL or Famicom Disk System, no extra sound from the cartridges that had it, no MMC5 split screen, and for now it has only been tested on Windows. The code and the CMake build instructions are in [the repository](https://github.com/RafaelLeonTorres/EmuladorNes).

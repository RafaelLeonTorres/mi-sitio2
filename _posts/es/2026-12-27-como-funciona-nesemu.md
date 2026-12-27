---
title: "Cómo funciona NesEmu: un emulador de NES en C++20 y SDL3"
seo_title: "Cómo funciona NesEmu: un emulador de NES"
description: "Un emulador de NES en C++20 con SDL3: la consola aparte de las ventanas, pruebas con ROMs, rebobinado, adelanto de cuadros y 14 mappers."
lang: es
locale: es_MX
ref: como-funciona-nesemu
date: 2026-12-27 09:00:00 -0600
permalink: /blog/como-funciona-nesemu/
image: /assets/img/blog/nesemu/og-es.png
tags: [C++, SDL3, Emulación, Pruebas]
repo: https://github.com/RafaelLeonTorres/EmuladorNes
---

[NesEmu](https://github.com/RafaelLeonTorres/EmuladorNes) es un emulador de NES para Windows escrito en **C++20 con SDL3**. Abre una biblioteca con tus juegos, guarda estados con miniatura, **rebobina la partida** y funciona con un mando de Xbox sin configurar nada. Es un proyecto de portafolio, así que en este post, más que listar funciones, cuento cómo está armado y por qué tomé cada decisión. Lo más interesante es el reloj: la consola tiene que avanzar al ritmo de cada acceso a memoria, o los juegos se ven mal.

> El repositorio no trae juegos: para usarlo hacen falta tus propias ROMs. Las capturas y el video son de CRIMSON REQUIEM, un demo original de NES propio.

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Video de demostración de NesEmu" poster="{{ '/assets/video/nesemu.webp' | relative_url }}">
    <source src="{{ '/assets/video/nesemu.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/nesemu.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>Recorrido sin audio: la biblioteca, la pantalla de título de CRIMSON REQUIEM y el primer nivel (un hoyo, unos bloques, una torreta y un punto de control), el menú de pausa, las ranuras de guardado con miniatura y los ajustes de emulación.</figcaption>
</figure>

## Qué hace

- **Biblioteca de juegos:** lee tus carpetas, toma la portada sola a los 30 segundos de juego, marca favoritos y busca por nombre. También puedes arrastrar un `.nes` a la ventana.
- **Diez ranuras de guardado** con miniatura y fecha, guardado rápido, la batería del cartucho (`.sav`) y, al cerrar, un estado automático para seguir donde quedaste.
- **Rebobinar, avance rápido, cámara lenta** y cuadro a cuadro, además de **trucos Game Genie** escritos con el teclado o con el mando.
- **Imagen a tu gusto:** escala entera o ajustada a la ventana, proporción de televisor (8:7), filtros, Scale2x y Scale3x, líneas de barrido, máscara CRT y paletas `.pal`.
- **Controles:** el mando de Xbox funciona al conectarlo, admite dos jugadores y botones turbo, y las teclas y botones se pueden reasignar.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/biblioteca.webp' | relative_url }}" alt="Biblioteca de NesEmu con la portada de CRIMSON REQUIEM, la búsqueda, el orden, los favoritos y, abajo, el mapper del juego y cuándo se jugó." width="780" height="640" loading="lazy">
  <figcaption>La biblioteca: la portada se toma sola mientras juegas.</figcaption>
</figure>

## La consola no sabe de ventanas

El código se divide en dos. `src/core` es la consola: la CPU 6502, la PPU (gráficos), la APU (sonido), el cartucho y los *mappers*, solo con la biblioteca estándar de C++. `src/app` es la aplicación, con SDL3 y Dear ImGui para los menús. La aplicación le pasa botones al núcleo y recibe una imagen y muestras de audio; nada más.

Esa frontera se paga sola en las pruebas. El mismo núcleo corre sin ventana, así que puede ejecutar ROMs de prueba, sacar una huella de la imagen para comparar dos versiones y comprobar que guardar y cargar un estado deja todo exactamente igual.

## El reloj lo lleva la CPU

En la consola real, el chip de gráficos avanza tres puntos por cada ciclo de la CPU, y muchos juegos cuentan con eso: cambian el desplazamiento a media pantalla para dejar quieto el marcador, o esperan a que el primer sprite toque el fondo. Por eso aquí no se emula instrucción por instrucción: cada lectura o escritura de la CPU hace avanzar la consola un ciclo.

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

Dos puntos antes del acceso y uno después, de modo que la PPU está donde debe cuando la CPU la lee o la escribe. Las pausas de la DMA (al copiar los sprites o al leer muestras de sonido) pasan por el mismo camino.

## Rebobinar con 20 MB

Un estado guardado pesa unos 260 KB, casi todo la imagen. Para rebobinar se guarda en memoria un estado cada dos cuadros **sin la imagen**: en la mayoría de los juegos quedan unos 20 KB, y 30 segundos de partida caben en unos 20 MB. Al rebobinar se carga el estado y se emula un cuadro para volver a dibujarlo; como cada cuadro en pantalla retrocede dos de juego, la partida va hacia atrás al doble de velocidad.

El **adelanto de cuadros** usa la misma pieza para quitar retardo. Muchos juegos tardan uno o dos cuadros en reaccionar a un botón, así que el emulador avanza esos cuadros a escondidas y sin sonido, muestra el resultado y vuelve atrás.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/emulacion.webp' | relative_url }}" alt="Pestaña Emulación de los ajustes: avance rápido 4x, cámara lenta 50 %, rebobinado de 30 segundos y adelanto de cuadros desactivado." width="780" height="640" loading="lazy">
  <figcaption>Velocidades, rebobinado y adelanto se cambian sin salir del juego.</figcaption>
</figure>

## Estados con miniatura

Guardar un estado es recorrer cada pieza de la consola y escribir sus campos; cargarlo recorre lo mismo en el mismo orden, con una sola función para las dos cosas. Cada estado lleva la identificación del juego, así que no se carga en otro, y un archivo dañado se rechaza sin tocar la partida.

<figure>
  <img src="{{ '/assets/img/blog/nesemu/ranuras.webp' | relative_url }}" alt="Pantalla Guardar estado con tres ranuras ocupadas, cada una con miniatura y fecha, y siete vacías." width="780" height="640" loading="lazy">
  <figcaption>Diez ranuras por juego, cada una con la imagen del momento.</figcaption>
</figure>

## Mappers

Los cartuchos traían circuitos propios para cambiar de banco la memoria: los *mappers*. NesEmu admite 14 (0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 66, 69, 71 y 206). Cada uno es una clase con la misma interfaz. Las rarezas, como las *nametables* propias del MMC5 o el contador de ciclos del FME-7, son ganchos opcionales que el núcleo solo llama si el cartucho los pide, para que los demás casi no paguen por ellos.

El MMC2, el de *Punch-Out!!*, muestra lo peculiar que puede ser uno: cambia de banco los gráficos cuando la PPU lee ciertos azulejos, y el cambio vale a partir de la lectura siguiente.

```cpp
u8 ppuRead(u16 addr) override {
    const u8 value = Mapper::ppuRead(addr);  // con el banco de antes
    const u16 row = addr & 0x0FF8;
    const int half = (addr >> 12) & 1;
    if ((row == 0x0FD8 || row == 0x0FE8) && (half == 1 || mmc4_ || (addr & 7) == 0))
        latch_[half] = (row == 0x0FE8) ? 1 : 0;
    return value;
}
```

Esto trae un detalle: la opción que quita el límite de ocho sprites por línea lee gráficos de más, así que usa una lectura sin efectos para no mover ese pestillo.

## Más rápido sin cambiar un píxel

El núcleo ganó cerca de un tercio de velocidad componiendo los sprites de cada línea una sola vez, decidiendo primero qué tipo de línea se dibuja, recalculando la mezcla de sonido solo cuando cambia un canal y compilando con `/Ob3`. La condición para aceptar cada cambio era que la imagen y el WAV salieran idénticos a los de antes en más de mil cuadros de cinco juegos. Hoy corre unas seis veces más rápido que la consola real.

## Pruebas

La CPU se compara instrucción por instrucción con el registro de referencia de `nestest` (8991 instrucciones). Después corren las ROMs de prueba de la comunidad: pasan 82 de 83. La que falla, `6-MMC3_alt`, pide el comportamiento de otra revisión del mismo chip, y no se pueden cumplir las dos a la vez. Hay además pruebas unitarias de la aplicación y de los *mappers*, estas con ROMs armadas a mano en las que cada banco lleva su número escrito. Y los menús se prueban con un mando virtual: la aplicación emula unos cuadros, pulsa botones y guarda la captura.

## Lo que dejé fuera

No emula PAL ni el Famicom Disk System, ni el sonido extra de algunos cartuchos, ni la pantalla partida del MMC5, y por ahora solo está probado en Windows. El código y cómo compilarlo con CMake están en [el repositorio](https://github.com/RafaelLeonTorres/EmuladorNes).

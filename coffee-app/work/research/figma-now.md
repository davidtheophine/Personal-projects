# What Figma can make now (December 2026)

From Figma's skills on this Mac (plugin typings 2.2.211) and the Config 2026 recap (June 24).

## Effects (native, stackable, per layer)
- Drop shadow, inner shadow (with spread, blend mode, "show behind transparent").
- Layer blur and background blur, each **normal or progressive** (a start and end radius along a direction).
- **Noise**: mono, duo or multitone; size, density, opacity.
- **Texture**: a grain/paper texture with size and radius.
- **Glass**: light angle and intensity, refraction, depth, dispersion (chromatic), frost (blur). The Liquid Glass look.

## Shaders (WebGPU, fills and effects)
Chrome, frosted glass, halftone, dithering, Riso print, gradient map, luminance particles, and custom SkSL-like
shaders. They take parameters, stack with effects, and can be keyframed in Motion.

## 3D transforms
Per layer: rotateX, rotateY, rotateZ, translateZ, with a pivot. On the container: a shared perspective (scene3d) and
preserve-3d, so children share one space. Animatable with Motion.

## Motion (open beta)
A timeline per frame; keyframes on position, size, scale, rotation, opacity, radius, fills, strokes, effects, 3D.
Easing: cubic bezier, presets, **spring** (stiffness, damping, mass). Animation styles (reusable), text stagger
(per letter, word or line), motion variables with modes. Export MP4, GIF, WebM, animated SVG. Dev Mode copies CSS,
JSON, motion.dev or React.

## Also
- Variables with modes (each coffee can be a mode: its colours, its words).
- Figma Draw: brushes, textures, vector editing.
- Weave: generative image/video tools, "Transfer style".
- Generative plugins and code layers (live React in the canvas).

## How the prototype maps to it

| Prototype | Figma |
| --- | --- |
| flex | auto layout |
| CSS custom properties | variables, modes |
| CSS 3D | 3D transforms |
| motion.dev | Motion |
| backdrop-filter (+ displacement) | Glass, background blur |
| feTurbulence | Noise, Texture |
| WebGL shader | shader fill/effect |

# Workscape design system

Workscape uses the atmosphere of a late-evening 16-bit coworking studio. The illustration carries the rich color and detail. The application uses compact, quiet surfaces for workplace tasks.

| Token | Value | Use |
| --- | --- | --- |
| Canvas | `#101218` | Charcoal application background |
| Surface | `#171b24` | Slate shell, form pane and employee directory |
| Field | `#1d222d` | Inputs and compact secondary actions |
| Border | `#343c4a` | Dividers and control boundaries |
| Text | `#f5f0e7` | Off-white primary text |
| Muted | `#abb5c5` | Supporting text and labels |
| Amber | `#ffc263` | Main actions and the original block-W mark |
| Cool | `#9ed7e8` | Keyboard focus and informational feedback |
| Coral | `#ff9b90` | Errors and inactive states |

- Pair the original stepped-W symbol with the Workscape wordmark. Use Silkscreen selectively for the wordmark and screen headings. Use Segoe UI or the system sans-serif for labels, body text and controls.
- Keep authentication in one split frame with an illustrated scene and a compact form. Stack the art over the form on mobile. Use the same compact header, 5px corners, slate controls and amber primary actions on authenticated pages.
- Keep the People view easy to scan using dividers, initials and readable role text. Reserve color and icons for meaningful states and actions. Use single-pixel borders, clear contrast, visible focus and minimal decoration. Avoid gradients, nested cards and ornamental badges.
- Keep empty, untouched controls visually neutral. Reveal field errors on blur after editing or after submission. Place messages by the relevant field, associate them with the input and focus the first invalid input on submission. Retain native constraints and server-side validation.
- Use bounded, stepped changes in ambient office lighting. Respect `prefers-reduced-motion`. Keep motion outside form controls and preserve the artwork at every viewport size. The coworker poses are static in this illustration.
- Use [21st.dev’s sign-in and navigation catalog](https://21st.dev/community/components) for layout and interaction references. Build original Workscape components with React, Bootstrap 5 and CSS Modules.

## Asset credits

- `frontend/public/night-office.webp` is an original generated Workscape illustration. The supplied screenshots are artistic reference only and their game characters, assets and interfaces were not reproduced.
- `frontend/public/office/` contains original 16×16 office tiles, furniture PNGs and twelve selectable character appearances with four-direction movement, seated frames and conversation portraits, generated from [the project art source](frontend/tools/build-office-art.cjs). The office remains the main surface, with compact charcoal and slate chat, help and notification panels.
- [Silkscreen](https://github.com/google/fonts/tree/main/ofl/silkscreen) is self-hosted under the SIL Open Font License 1.1. The license accompanies the font under `frontend/public/fonts/`.

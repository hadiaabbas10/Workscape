# Workscape visual direction

The six [user-supplied references](../references/) guide the art direction for one original, top-down pixel-art coworking office. Keep the reference images outside the app’s public assets. Source and credit licensed tilesets and sprites for the implementation.

| Reference | Apply to Workscape |
| --- | --- |
| [01 · Office overview](../references/01-office-overview.png) | Make the office readable at a glance. Place team desk clusters near the center, with distinct rooms around clearly walkable circulation. |
| [02 · Interior detail](../references/02-interior-detail.png) | Use warm wood, sage upholstery, greenery, layered shelves and window lighting. Apply the material and furniture detail within the map’s top-down perspective. |
| [03 · Office circulation](../references/03-office-circulation.png) | Use clear routes from reception to desks, focus spaces and meeting rooms. Give rooms recognizable entrances and use plants and floor textures as landmarks. |
| [04 · Workstations](../references/04-workstations.png) | Give desks readable silhouettes, consistent workstation spacing, monitors and chairs. Leave clearance for avatar movement and nearby interaction prompts. |
| [05 · Room thresholds](../references/05-room-thresholds.png) | Distinguish rooms using doorway accents and furniture arrangements. Keep labels and status visible, and enforce private room access on the server. |
| [06 · Avatar animation](../references/06-avatar-animation.png) | Use consistent-scale, four-direction sprites with distinct idle and walking frames. Show employee names and availability above avatars. |

## Main application interface

[The Workscape design system](../DESIGN_SYSTEM.md) defines the current charcoal and slate palette, typography, motion and component rules for the application shell and authentication.

Use [21st.dev’s React component library](https://21st.dev/community/components) as a reference for sign-in layouts, navigation, dialogs, forms, dropdowns and notification patterns. Adapt those patterns to Workscape’s slate and charcoal surfaces, amber actions and restrained coral status accents.

The desktop layout emphasizes the Phaser map between a compact navigation sidebar and a collapsible people/activity panel. Put workspace search, notifications and profile controls in the top bar. Use a contextual panel for nearby objects and a chat drawer that leaves the map usable. On small screens, prioritize ordinary navigation, people and workplace actions with direct access to the map.

Adapt any selected Tailwind/shadcn styling to the project’s existing Bootstrap 5 and CSS Modules approach. Preserve native form constraints, visible keyboard focus, dialog focus management, and labeled loading and error states. Record the source and license of any adopted component. Keep 21st.dev component selection focused on interface elements that support the core workflows.

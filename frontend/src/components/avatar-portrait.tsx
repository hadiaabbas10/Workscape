export const avatarOptions = [
  "Long dark hair · teal jacket",
  "Brown side part · coral apron",
  "Copper bun · gold scarf",
  "Dark curls · violet hoodie",
  "Short fade · sage tee",
  "Swept hair and glasses · rose vest",
  "Dark braid · lilac vest",
  "Light brown part and glasses · blue scarf",
  "Long auburn hair · rust jacket",
  "Dark fade · moss hoodie",
  "Silver bun and glasses · honey apron",
  "Black curls · ocean tee",
] as const;

export function AvatarPortrait({ variant }: { variant: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        flex: "0 0 24px",
        width: 24,
        height: 32,
        backgroundImage: "url(/office/crew-portraits.png)",
        backgroundPosition: `-${24 * variant}px 0`,
        imageRendering: "pixelated",
      }}
    />
  );
}

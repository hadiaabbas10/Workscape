export const EXECUTIVE_DEMO_USERNAME = "demo_nauman_zafar";

export function universityDemoEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.WORKSCAPE_DEMO_ENABLED !== "false"
  );
}

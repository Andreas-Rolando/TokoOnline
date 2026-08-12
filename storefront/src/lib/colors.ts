export const COLOR_HEX: Record<string, string> = {
  Hitam: "#201f1d",
  Olive: "#6b6b3a",
  Navy: "#26314a",
  Cream: "#e8dcc4",
  Default: "#c9c2b8",
};

export function stripeBg(colorName: string): string {
  const hex = COLOR_HEX[colorName] ?? COLOR_HEX.Default;
  return `repeating-linear-gradient(135deg, ${hex} 0px, ${hex} 2px, #eae7e7 2px, #eae7e7 20px)`;
}

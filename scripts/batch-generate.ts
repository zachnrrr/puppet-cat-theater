import { file } from "bun";
import { mkdir } from "fs/promises";

async function main() {
  const wishlistPath = "docs/prop-wishlist.md";
  const assetsDir = "src/assets";

  console.log(`[batch-gen] Reading prop wishlist from ${wishlistPath}...`);

  const wishlistFile = file(wishlistPath);
  if (!(await wishlistFile.exists())) {
    console.error(`[batch-gen] Error: Wishlist file "${wishlistPath}" not found.`);
    process.exit(1);
  }

  const content = await wishlistFile.text();
  const lines = content.split("\n");
  const props: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    // Skip empty lines, markdown titles, or comments starting with '#'
    if (trimmed && !trimmed.startsWith("#")) {
      props.push(trimmed);
    }
  }

  if (props.length === 0) {
    console.log("[batch-gen] No valid props found in wishlist.");
    return;
  }

  console.log(`[batch-gen] Found ${props.length} props. Starting batch generation...`);

  // Ensure output assets directory exists
  try {
    await mkdir(assetsDir, { recursive: true });
  } catch {
    // Ignore if exists
  }

  for (const prop of props) {
    const safeName = prop.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const outPath = `${assetsDir}/${safeName}.png`;

    console.log(`[batch-gen] Generating prop "${prop}" -> ${outPath}...`);

    // Spawn the generate-asset CLI subprocess
    const proc = Bun.spawn([
      "bun",
      "run",
      "scripts/generate-asset.ts",
      "--prompt",
      prop,
      "--out",
      outPath,
    ]);

    const exitCode = await proc.exited;
    if (exitCode === 0) {
      console.log(`[batch-gen] Success: "${prop}" generated.`);
    } else {
      console.error(`[batch-gen] Failed generating: "${prop}" (Exit code ${exitCode})`);
    }
  }

  console.log("[batch-gen] Batch generation complete! 🐱🎨");
}

main();

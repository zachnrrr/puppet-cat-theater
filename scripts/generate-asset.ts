import { argv } from "bun";
import { write } from "bun";

// 1. Establish static PNG CRC lookup table for fast checksum calculations
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c;
}

function computeCrc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Packs raw chunk data with type prefix and big-endian sizes/CRC footers
 */
function createPngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const len = data.length;
  const chunk = new Uint8Array(4 + 4 + len + 4);

  // Chunk Length (big-endian)
  chunk[0] = (len >>> 24) & 0xff;
  chunk[1] = (len >>> 16) & 0xff;
  chunk[2] = (len >>> 8) & 0xff;
  chunk[3] = len & 0xff;

  // Type Signature
  chunk.set(typeBytes, 4);

  // Payload
  chunk.set(data, 8);

  // Checksum calculation (Type + Data)
  const crcInput = new Uint8Array(4 + len);
  crcInput.set(typeBytes, 0);
  crcInput.set(data, 4);
  const crcVal = computeCrc32(crcInput);

  const footerOffset = 8 + len;
  chunk[footerOffset] = (crcVal >>> 24) & 0xff;
  chunk[footerOffset + 1] = (crcVal >>> 16) & 0xff;
  chunk[footerOffset + 2] = (crcVal >>> 8) & 0xff;
  chunk[footerOffset + 3] = crcVal & 0xff;

  return chunk;
}

/**
 * Draws high-fidelity, cartoony procedural props with full alpha-channel transparency
 */
function drawProceduralPixelArt(prompt: string, pixels: Uint8Array) {
  const lower = prompt.toLowerCase();

  // Helper to draw a single RGBA pixel
  const setPixel = (x: number, y: number, r: number, g: number, b: number, a: number) => {
    if (x < 0 || x >= 512 || y < 0 || y >= 512) return;
    const idx = y * 2049 + 1 + x * 4;
    pixels[idx] = r;
    pixels[idx + 1] = g;
    pixels[idx + 2] = b;
    pixels[idx + 3] = a;
  };

  // Helper to draw a colored solid circle
  const drawCircle = (
    cx: number,
    cy: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ) => {
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) {
          setPixel(x, y, r, g, b, a);
        }
      }
    }
  };

  // Helper to draw a filled rectangle
  const drawRect = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        setPixel(x, y, r, g, b, a);
      }
    }
  };

  // 1. Initialize buffer with full alpha transparency
  for (let y = 0; y < 512; y++) {
    pixels[y * 2049] = 0; // PNG Filter type none
    for (let x = 0; x < 512; x++) {
      const idx = y * 2049 + 1 + x * 4;
      pixels[idx] = 0;
      pixels[idx + 1] = 0;
      pixels[idx + 2] = 0;
      pixels[idx + 3] = 0; // Alpha = 0
    }
  }

  // 2. Procedurally compose prop illustration based on keywords
  if (lower.includes("yarn")) {
    // Beautiful cozy pink/magenta yarn ball
    drawCircle(256, 256, 160, 255, 94, 151, 255); // Magenta base

    // Draw golden thread wraps
    for (let i = -120; i <= 120; i += 32) {
      for (let t = -120; t <= 120; t++) {
        const x = Math.round(256 + t);
        const y = Math.round(256 + i + Math.sin(t * 0.035) * 22);
        const dx = x - 256;
        const dy = y - 256;
        if (dx * dx + dy * dy <= 154 * 154) {
          drawCircle(x, y, 4, 255, 215, 0, 255); // Golden thread
        }
      }
    }
    // Draw some organic loose threads wiggling off the ball
    for (let t = 0; t < 120; t++) {
      const x = Math.round(360 + t * 0.6);
      const y = Math.round(320 + Math.sin(t * 0.08) * 15 + t * 0.4);
      drawCircle(x, y, 3, 255, 94, 151, 255);
    }
  } else if (lower.includes("fish")) {
    // Cute cyan/turquoise fish cat toy
    // Fish Body
    for (let x = 110; x <= 350; x++) {
      const w = 240;
      const h = 75;
      const dx = x - 230;
      const boundY = h * Math.sqrt(1 - (dx * dx) / ((w * w) / 4));
      if (!isNaN(boundY)) {
        for (let y = Math.round(256 - boundY); y <= Math.round(256 + boundY); y++) {
          // Draw scales texture pattern
          if ((x + y) % 18 < 6) {
            setPixel(x, y, 46, 180, 190, 255); // Dark scale
          } else {
            setPixel(x, y, 54, 209, 220, 255); // Light cyan
          }
        }
      }
    }
    // Tail fin polygon sweep
    for (let x = 350; x <= 410; x++) {
      const spread = (x - 350) * 0.8;
      for (let y = Math.round(256 - spread); y <= Math.round(256 + spread); y++) {
        setPixel(x, y, 54, 209, 220, 255);
      }
    }
    // Large cartoon eyes
    drawCircle(165, 235, 12, 255, 255, 255, 255); // White eye back
    drawCircle(165, 235, 6, 18, 16, 26, 255); // Dark pupil
  } else if (lower.includes("cup") || lower.includes("espresso")) {
    // A golden/yellow ceramic espresso cup
    // Handle
    for (let y = 220; y <= 300; y++) {
      for (let x = 320; x <= 375; x++) {
        const dx = x - 340;
        const dy = y - 260;
        const dist = dx * dx + dy * dy;
        if (dist >= 18 * 18 && dist <= 32 * 32) {
          setPixel(x, y, 255, 182, 70, 255);
        }
      }
    }
    // Cup cylindrical base
    drawRect(180, 200, 320, 320, 255, 200, 80, 255);
    // Dark brown espresso rim highlight
    drawRect(180, 185, 320, 200, 101, 67, 33, 255);
    // Gold rim
    drawRect(170, 175, 330, 185, 255, 220, 0, 255);
  } else if (lower.includes("hat")) {
    // A dapper black top hat with pink band
    // Brim
    for (let y = 300; y <= 335; y++) {
      for (let x = 120; x <= 392; x++) {
        const dy = y - 315;
        const dx = x - 256;
        if ((dx * dx) / (136 * 136) + (dy * dy) / (16 * 16) <= 1.0) {
          setPixel(x, y, 32, 28, 44, 255);
        }
      }
    }
    // Hat Cylinder Crown
    drawRect(176, 130, 336, 305, 32, 28, 44, 255);
    // Bright pink ribbon band
    drawRect(176, 280, 336, 305, 255, 94, 151, 255);
    // Gold buckle detail on ribbon center
    drawRect(240, 280, 272, 305, 255, 215, 0, 255);
  } else {
    // Elegant generic golden star prop
    for (let y = 100; y <= 412; y++) {
      for (let x = 100; x <= 412; x++) {
        const dx = x - 256;
        const dy = y - 256;
        // Mathematical star envelope representation
        const sizeFactor = 150;
        if (Math.abs(dx) + Math.abs(dy) <= sizeFactor) {
          setPixel(x, y, 255, 215, 0, 255);
        }
      }
    }
  }
}

/**
 * Builds and encodes a fully standard, highly compatible 512x512 transparent PNG
 */
function generateProceduralPng(prompt: string): Uint8Array {
  // PNG Signature Header
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR chunk parameters (512x512, 8-bit color depth, RGBA color type 6)
  const ihdrData = new Uint8Array([
    0,
    0,
    2,
    0, // Width = 512
    0,
    0,
    2,
    0, // Height = 512
    8, // Bit depth = 8
    6, // Color type = RGBA
    0, // Compression (standard zlib)
    0, // Filter method none
    0, // Interlace method none
  ]);
  const ihdrChunk = createPngChunk("IHDR", ihdrData);

  // Pre-allocate raw uncompressed IDAT scanline buffer
  // Size = Height * (Width * 4 bytes + 1 filter byte) = 512 * 2049 = 1,049,088
  const rawIdat = new Uint8Array(512 * 2049);
  drawProceduralPixelArt(prompt, rawIdat);

  // Compress pixel scanlines using Bun's native high-performance deflate sync method
  const compressedIdat = Bun.deflateSync(rawIdat);
  const idatChunk = createPngChunk("IDAT", compressedIdat);

  // IEND completion chunk
  const iendChunk = createPngChunk("IEND", new Uint8Array(0));

  // Concatenate bytes into full output stream
  const pngBytes = new Uint8Array(
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length,
  );
  let offset = 0;
  pngBytes.set(signature, offset);
  offset += signature.length;
  pngBytes.set(ihdrChunk, offset);
  offset += ihdrChunk.length;
  pngBytes.set(idatChunk, offset);
  offset += idatChunk.length;
  pngBytes.set(iendChunk, offset);

  return pngBytes;
}

/**
 * Main execution entrypoint for CLI command
 */
async function main() {
  // Simple command line argument parsing
  const args = argv.slice(2);
  let prompt = "";
  let outPath = "";
  let provider = "mock"; // Pluggable providers: mock, openai, stability

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--prompt" || args[i] === "-p") {
      prompt = args[i + 1] || "";
      i++;
    } else if (args[i] === "--out" || args[i] === "-o") {
      outPath = args[i + 1] || "";
      i++;
    } else if (args[i] === "--provider") {
      provider = args[i + 1] || "mock";
      i++;
    }
  }

  if (!prompt || !outPath) {
    console.error(
      "Usage: bun run scripts/generate-asset.ts --prompt <prompt> --out <outputPath> [--provider mock|openai|stability]",
    );
    process.exit(1);
  }

  console.log(
    `[asset-gen] Preparing prop: "${prompt}" -> Path: ${outPath} (Provider: ${provider})`,
  );

  let pngBuffer: Uint8Array | null = null;

  // 1. Pluggable API Providers
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    try {
      console.log("[asset-gen] Connecting to OpenAI DALL-E...");
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          prompt: `${prompt}, stylized cute cartoony transparent PNG, centered, white background`,
          n: 1,
          size: "512x512",
          response_format: "b64_json",
        }),
      });

      const json = (await response.json()) as any;
      if (json.data && json.data[0]) {
        const b64 = json.data[0].b64_json;
        pngBuffer = new Uint8Array(Buffer.from(b64, "base64"));
      } else {
        throw new Error(JSON.stringify(json.error || json));
      }
    } catch (e) {
      console.warn("[asset-gen] OpenAI request failed. Falling back to procedural graphics:", e);
    }
  } else if (provider === "stability" && process.env.STABILITY_API_KEY) {
    try {
      console.log("[asset-gen] Connecting to Stability AI...");
      const response = await fetch(
        "https://api.stability.ai/v1/generation/stable-diffusion-v1-6/text-to-image",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.STABILITY_API_KEY}`,
            Accept: "image/png",
          },
          body: JSON.stringify({
            text_prompts: [
              {
                text: `${prompt}, cute game asset sprite, transparent background, isolated 2d vector look`,
                weight: 1.0,
              },
            ],
            cfg_scale: 7,
            height: 512,
            width: 512,
            samples: 1,
            steps: 30,
          }),
        },
      );

      if (response.ok) {
        pngBuffer = new Uint8Array(await response.arrayBuffer());
      } else {
        const errText = await response.text();
        throw new Error(`Stability API rejected generating: ${errText}`);
      }
    } catch (e) {
      console.warn("[asset-gen] Stability request failed. Falling back to procedural graphics:", e);
    }
  }

  // 2. Default high-fidelity local procedural fallback
  if (!pngBuffer) {
    console.log("[asset-gen] Running offline procedural PNG encoder...");
    pngBuffer = generateProceduralPng(prompt);
  }

  // 3. Write file cleanly to workspace
  try {
    await write(outPath, pngBuffer);
    console.log(`[asset-gen] Success! Saved transparent prop asset to ${outPath}`);
  } catch (error) {
    console.error("[asset-gen] Failed writing image asset to disk:", error);
    process.exit(1);
  }
}

main();

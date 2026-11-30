#!/usr/bin/env node
// Encrypted file store.
//
//   archive/plain/   readable files, gitignored, never committed
//   archive/enc/     AES-256-GCM encrypted copies, committed
//   archive/.key     the key, gitignored. Back it up outside the repo: without it
//                    the encrypted files cannot be read by anyone, you included.
//
// Usage (from the repo root, needs only Node):
//   node archive/store.mjs init                create archive/.key (once; copy it to other machines)
//   node archive/store.mjs add <file>...       copy files into plain/ and encrypt them
//   node archive/store.mjs encrypt             encrypt everything in plain/ into enc/
//   node archive/store.mjs decrypt             decrypt everything in enc/ into plain/
//
// STORE_KEY (64 hex chars) in the environment overrides archive/.key.
// Encryption is deterministic per file content, so re-encrypting an unchanged file
// produces identical bytes and git shows no diff.

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PLAIN = path.join(DIR, "plain");
const ENC = path.join(DIR, "enc");
const KEYFILE = path.join(DIR, ".key");
const MAGIC = Buffer.from("STORE001");
const EXT = ".enc";

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function loadKey() {
  const hex = (process.env.STORE_KEY || (fs.existsSync(KEYFILE) ? fs.readFileSync(KEYFILE, "utf8") : "")).trim();
  if (!hex) die("No key. Put it in archive/.key (or STORE_KEY), or run `node archive/store.mjs init` for a new one.");
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) die("Key must be 64 hex characters.");
  return Buffer.from(hex, "hex");
}

function encrypt(key, name, data) {
  const packed = gzipSync(data, { level: 9 });
  // Synthetic IV: same name + content gives the same IV, different content a different one.
  const iv = createHmac("sha256", key).update(name).update("\0").update(packed).digest().subarray(0, 12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(name));
  const body = Buffer.concat([c.update(packed), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}

function decrypt(key, name, blob) {
  if (!blob.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("not a store file");
  let o = MAGIC.length;
  const iv = blob.subarray(o, (o += 12));
  const tag = blob.subarray(o, (o += 16));
  const d = createDecipheriv("aes-256-gcm", key, iv);
  d.setAAD(Buffer.from(name));
  d.setAuthTag(tag);
  return gunzipSync(Buffer.concat([d.update(blob.subarray(o)), d.final()]));
}

function writeIfChanged(file, data) {
  if (fs.existsSync(file) && fs.readFileSync(file).equals(data)) return false;
  fs.writeFileSync(file, data);
  return true;
}

function encryptOne(key, name) {
  const changed = writeIfChanged(path.join(ENC, name + EXT), encrypt(key, name, fs.readFileSync(path.join(PLAIN, name))));
  console.log(`${changed ? "encrypted" : "unchanged"}  ${name}`);
}

const [cmd, ...args] = process.argv.slice(2);
fs.mkdirSync(PLAIN, { recursive: true });
fs.mkdirSync(ENC, { recursive: true });

switch (cmd) {
  case "init": {
    if (fs.existsSync(KEYFILE)) die("archive/.key already exists; not overwriting it.");
    fs.writeFileSync(KEYFILE, randomBytes(32).toString("hex") + "\n");
    console.log("Created archive/.key. Back it up outside the repo.");
    break;
  }
  case "add": {
    if (!args.length) die("Usage: node archive/store.mjs add <file.txt>...");
    const key = loadKey();
    for (const src of args) {
      const name = path.basename(src);
      fs.copyFileSync(src, path.join(PLAIN, name));
      encryptOne(key, name);
    }
    break;
  }
  case "encrypt": {
    const key = loadKey();
    for (const name of fs.readdirSync(PLAIN).sort()) {
      if (fs.statSync(path.join(PLAIN, name)).isFile()) encryptOne(key, name);
    }
    break;
  }
  case "decrypt": {
    const key = loadKey();
    for (const f of fs.readdirSync(ENC).sort()) {
      if (!f.endsWith(EXT)) continue;
      const name = f.slice(0, -EXT.length);
      try {
        const changed = writeIfChanged(path.join(PLAIN, name), decrypt(key, name, fs.readFileSync(path.join(ENC, f))));
        console.log(`${changed ? "decrypted" : "unchanged"}  ${name}`);
      } catch (e) {
        die(`Failed to decrypt ${f} (wrong key or damaged file): ${e.message}`);
      }
    }
    break;
  }
  default:
    die("Usage: node archive/store.mjs <init | add <file>... | encrypt | decrypt>");
}

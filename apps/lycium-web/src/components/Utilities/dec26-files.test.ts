import { expect, test } from "vitest";
import { rejectAnimatedImage } from "./imageMetadataModel";

test("detects PNG animation control chunk without matching arbitrary text",async ()=>{
  const signature=Buffer.from("89504e470d0a1a0a","hex");
  const animated=Buffer.from("000000086163544c000000020000000000000000","hex");
  const still=Buffer.from("00000008694441546163544c0000000000000000","hex");
  await expect(rejectAnimatedImage(new Blob([signature,animated],{type:"image/png"}))).rejects.toThrow("Animated PNG");
  await expect(rejectAnimatedImage(new Blob([signature,still],{type:"image/png"}))).resolves.toBeUndefined();
});
test("detects WebP animation flag and normal still extended WebP",async ()=>{
  const animated=Buffer.from("524946461600000057454250565038580a00000002000000000000000000","hex");
  const still=new Uint8Array(animated);still[20]=0;
  await expect(rejectAnimatedImage(new Blob([animated],{type:"image/webp"}))).rejects.toThrow("Animated WebP");
  await expect(rejectAnimatedImage(new Blob([still],{type:"image/webp"}))).resolves.toBeUndefined();
});

import { expect, test } from "@playwright/test";

test("Teleprompter advances at slow speed and exposes fullscreen controls", async ({ page }, info) => {
  await page.goto("/Lycium/utilities/teleprompter");
  await page.getByRole("textbox", { name: "Script" }).fill(Array.from({ length: 80 }, (_, i) => `Script line ${i}`).join("\n"));
  await page.getByRole("slider", { name: /Scroll speed/ }).fill("10");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const scroller = page.locator(".teleprompter-scroll-area");
  await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  const controls = page.locator(".teleprompter-fullscreen-controls");
  await expect.poll(async () => (await controls.isVisible()) || (await page.getByText(/Fullscreen is unavailable|Could not enter fullscreen/).isVisible())).toBe(true);
  if (await controls.isVisible()) {
    await controls.getByRole("button", { name: "Faster" }).click();
    await expect(controls.getByText("15 px/s")).toBeVisible();
    await page.screenshot({path: info.outputPath("teleprompter-fullscreen.png")});
    await controls.getByRole("button", { name: "Exit fullscreen" }).click();
    await expect(controls).toBeHidden();
  }
});

test("Screen recorder guards pending permission and preserves actual MP4 container", async ({ page }) => {
  await page.addInitScript(`
    class FakeTrack extends EventTarget { constructor(kind) { super(); this.kind=kind; } stop() {} }
    class FakeStream { constructor(tracks=[]) { this.tracks=tracks; } getTracks(){return this.tracks;} getVideoTracks(){return this.tracks.filter(t=>t.kind==="video");} getAudioTracks(){return this.tracks.filter(t=>t.kind==="audio");}}
    class FakeRecorder { constructor(){this.state="inactive";this.mimeType="video/mp4;codecs=avc1";} start(){this.state="recording";this.ondataavailable?.({data:new Blob(["fixture"],{type:"video/mp4"})});} stop(){this.state="inactive";this.onstop?.();}}
    Object.defineProperty(window,"MediaStream",{value:FakeStream});
    Object.defineProperty(window,"MediaRecorder",{value:FakeRecorder});
    Object.defineProperty(navigator.mediaDevices,"getDisplayMedia",{value:()=>new Promise(resolve=>{window.finishCapture=()=>resolve(new FakeStream([new FakeTrack("video")]));})});
  `);
  await page.goto("/Lycium/utilities/screen-recorder");
  await page.getByRole("checkbox", { name: "Include microphone" }).uncheck();
  await page.getByRole("button", { name: "Start Recording" }).click();
  await expect(page.getByRole("button", { name: "Requesting permission…" })).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Include microphone" })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { finishCapture:() => void }).finishCapture());
  await page.getByRole("button", { name: "Stop Recording" }).click();
  await expect(page.getByRole("link", { name: "Download MP4" })).toHaveAttribute("download", "lycium-recording.mp4");
});

test("Speech Reader invalidates changed inputs and reports cancellation", async ({ page }) => {
  await page.addInitScript(`
    const NativeWorker=window.Worker;
    class FakeSpeechWorker extends EventTarget {
      emit(data){this.dispatchEvent(new MessageEvent("message",{data}));}
      postMessage(message){
        if(message.type==="load") { setTimeout(()=>this.emit({type:"loaded",id:message.id,device:"wasm",precision:"fp32"}),50); }
        if(message.type==="generate"){
          if(message.text.includes("cancel")) return;
          const bytes=new Uint8Array(46),dv=new DataView(bytes.buffer);
          const ascii=(at,s)=>{for(let i=0;i<s.length;i++)bytes[at+i]=s.charCodeAt(i);};
          ascii(0,"RIFF");dv.setUint32(4,38,true);ascii(8,"WAVE");ascii(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,24000,true);dv.setUint32(28,48000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);ascii(36,"data");dv.setUint32(40,2,true);
          setTimeout(()=>this.emit({type:"audio",id:message.id,audio:new Blob([bytes],{type:"audio/wav"}),durationSeconds:1/24000,generationMs:1,audioPackMs:1,device:"wasm",precision:"fp32",queueWaitMs:0}),25);
        }
      }
      terminate(){}
    }
    window.Worker=class extends NativeWorker { constructor(url,options){ if(options?.name==="lycium-kokoro-narration") return new FakeSpeechWorker(); super(url,options); } };
  `);
  await page.goto("/Lycium/utilities/speech-reader");
  const input=page.getByRole("textbox", { name: /Text to read/ });
  await input.fill("Hello reader.");
  await page.getByRole("button", { name: "Generate locally" }).click();
  await expect(page.getByRole("link", { name: "Download WAV" })).toBeVisible();
  await input.fill("Please cancel this.");
  await expect(page.getByRole("link", { name: "Download WAV" })).toHaveCount(0);
  await page.getByRole("button", { name: "Generate locally" }).click();
  await expect(input).toBeDisabled();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Generation cancelled. You can try again.")).toBeVisible();
  await expect(input).toBeEnabled();
});

test("Speech Studio appends TXT and downloads editable script", async ({ page }, info) => {
  await page.goto("/Lycium/utilities/text-to-speech-reader");
  const script = page.getByLabel("Text to turn into speech");
  await script.fill("Existing passage.");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import TXT (append)" }).click();
  await (await chooser).setFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Unicode notes: café.") });
  await expect(script).toHaveValue("Existing passage.\n\nUnicode notes: café.");
  await page.screenshot({path: info.outputPath("speech-script-import.png"), fullPage: true});
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download TXT" }).click();
  expect((await download).suggestedFilename()).toBe("lycium-script.txt");
});

test("Study Radio opens the real player and links to the real mixer", async ({ page }, info) => {
  await page.route("https://embed.datamind.fm/**", route => route.fulfill({ contentType: "text/html", body: '<script>parent.postMessage({type:"dmfm:state",state:{playing:false,muted:false,volume:.5},nowPlaying:{title:"Fixture"}},"*")</script>' }));
  await page.goto("/Lycium/utilities/study-radio");
  await page.getByRole("button", { name: "Play radio" }).click();
  const dock = page.getByRole("complementary", { name: "Study Radio" });
  await expect(dock).toBeVisible();
  await expect(page.getByRole("slider", { name: "Radio volume" })).toHaveCount(1);
  await page.screenshot({path: info.outputPath("study-radio-dock.png"), fullPage: true});
  await page.getByRole("link", { name: "Open ambient sound mixer" }).click();
  await expect(page).toHaveURL(/ambient-sound-mixer/);
  await expect(dock).toBeVisible();
});

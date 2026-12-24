/**
 * Records short samples in different setups and reports how many kilobytes each produced, to show which part a phone
 * cannot record. Call straight from a tap (iOS needs it for sound).
 */
export async function recordingTest(): Promise<string> {
  const audio = new AudioContext();
  void audio.resume();
  const out = audio.createMediaStreamDestination();
  const tone = audio.createOscillator();
  const quiet = audio.createGain();
  quiet.gain.value = 0.001;
  tone.connect(quiet).connect(out);
  tone.start();

  const sample = async (w: number, h: number, picture: boolean, sound: boolean) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px";
      document.body.append(canvas);
      const g = canvas.getContext("2d")!;
      let n = 0;
      const draw = () => {
        g.fillStyle = `hsl(${(n += 20)} 80% 50%)`;
        g.fillRect(0, 0, w, h);
      };
      draw();
      const stream = picture ? canvas.captureStream(30) : new MediaStream();
      // a copy of the track, so stopping one sample leaves the next its sound
      if (sound) out.stream.getAudioTracks().forEach((t) => stream.addTrack(t.clone()));
      const recorder = new MediaRecorder(stream);
      let bytes = 0;
      recorder.ondataavailable = (e) => (bytes += e.data.size);
      const stopped = new Promise<void>((done) => {
        recorder.onstop = () => done();
        setTimeout(done, 5000);
      });
      recorder.start();
      const timer = setInterval(draw, 33);
      await new Promise((done) => setTimeout(done, 1200));
      recorder.stop();
      await stopped;
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      canvas.remove();
      return `${Math.round(bytes / 1024)} KB`;
    } catch (e) {
      return (e as Error).name;
    }
  };

  const results = [
    `small picture: ${await sample(360, 640, true, false)}`,
    `HD tall: ${await sample(720, 1280, true, false)}`,
    `HD wide: ${await sample(1280, 720, true, false)}`,
    `sound only: ${await sample(2, 2, false, true)}`,
    `small picture + sound: ${await sample(360, 640, true, true)}`,
    `sound state: ${audio.state}`,
  ];
  void audio.close();
  return results.join(" · ");
}

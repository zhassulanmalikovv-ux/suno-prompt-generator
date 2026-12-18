# Local Music Studio

Streamlit loads the committed React bundle only on the audio page. Rebuild in this directory with pnpm install --frozen-lockfile --config.auto-install-peers=false, pnpm run check and pnpm run build. Commit studio.js with source changes.

Inputs are decoded in browser memory (mono/stereo, 100 MiB, up to six minutes). No audio is sent to Streamlit. Leaving the page releases the session. Save results before navigating. OfflineAudioContext renders at 44.1 kHz. Mix preserves manual levels with overload protection. Presets normalize track RMS, EQ and compress vocals and master, then soft-limit samples. Targets are RMS, not LUFS or true peak. WAV export is stereo PCM24.

Separation downloads ONNX Runtime Web and the pinned timcsy/demucs-web-onnx model in split.js. Model bytes are verified and cached if allowed. Cancel terminates the worker. The instrumental is the source minus estimated vocals. Memory and speed depend on the browser. Test five seconds before a full track.

Smoke test with a stereo WAV and separate mono voice. Verify all three preset downloads have the source duration, nonzero samples and distinct levels. Try preview, cancel, retry, download both stems, play solo, mix and switch A/B. Check 375px width and both themes.

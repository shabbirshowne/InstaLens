# Method review

| Original method | Decision |
|---|---|
| Desktop console | Optional and experimental. In v1.1.0, desktop Brave on macOS was used for partial scans, list comparisons and exact searches. Live behavior depends on Instagram. Windows, Firefox, Safari and Edge remain unverified. |
| Archive upload | Recommended. Use the standalone viewer with extracted JSON. The live Pending upload alone does not import relationship lists. |
| Android Kiwi | Removed from instructions. The [upstream project](https://github.com/kiwibrowser/src.next/blob/kiwi/README.md) is archived. |
| Android Eruda | Removed. [Eruda](https://github.com/liriliri/eruda) documents a debugging console. Its availability does not verify the proposed browser workflow. |
| iPhone and iPad | Removed the untested extension instructions. [Apple's inspection guide](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios) describes a connected Mac. This does not validate a third-party extension. |
| Repeated mobile console method | Removed as a duplicate. The [Chrome paste warning](https://developer.chrome.com/blog/self-xss) is a safeguard. |
| Disk Mode | Local desktop alternative. Requires Node.js 24+ and sufficient disk space. |

Small viewport checks measure layout only. They do not test mobile file access, Web Workers, clipboard permissions, downloads, Safari extensions or the Instagram app. To report compatibility, test the offline sample and include OS, browser version, viewport and the first failed step. Never send your real archive.

## Independence

InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.

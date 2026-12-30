# Kindle Touch (K5, 2011): jailbreak, SSH and recovery route

Research for [issue #3](https://github.com/LesieckiP/kindle-weather/issues/3). Sources read on 30 December 2026. No package was downloaded, opened or run; nothing here has been tried on our Kindle.

Labels: **[P]** = primary source (the tool's author, its source code, or Amazon). **[W]** = community wiki or guide. **[A]** = forum or GitHub anecdote. **[I]** = my inference, not stated by a source.

## Recommended route

For a Kindle Touch on **5.3.7.3**. If it is on something older, see the [firmware table](#per-firmware-route) first.

**Two rules before anything else**

- **Do not factory reset or deregister this Kindle.** Amazon ended support on 20 May 2026 and says a reset device can never be registered again or used "in any way" ([Amazon][amz2012], [Amazon][amzreset]) **[P]**.
- **Get the recovery kit ready first**, not after something breaks (see [Recovery](#recovery-from-a-soft-brick)).

**Steps**

1. Charge fully. Turn on airplane mode. Check the exact version under Settings.
2. Get `kindle-jailbreak-1.16.N` from [NiLuJe's Snapshots thread][snap]. Unpack it with 7-Zip, then copy *the contents of* the inner `kindle-5.4-jailbreak.zip` to the Kindle's USB root. Eject and unplug.
3. Settings → Menu → **Update Your Kindle**. Success is `**** JAILBREAK ****` at the bottom of the screen; no real update runs. Restart the Kindle.
4. Install the **Rescue Pack** the same way, as the safety net. Check once that diagnostics mode opens and exits.
5. Install **USBNetwork 0.22.N**, using the `touch_pw` file, the same way.
6. Over the normal USB drive, add your SSH **public key** to `usbnet/etc/authorized_keys`, and set `USE_WIFI="true"` and `USE_WIFI_SSHD_ONLY="true"` in `usbnet/etc/config`.
7. Eject, **unplug**, turn Wi-Fi on, type `;un` in the search bar, then log in as `root` with the key.
8. Block updates: create an empty **folder** called `update.bin.tmp.partial` in the USB root. Do this last, because it can stop our own packages installing.
9. Only once SSH has worked reliably, turn on SSH at boot with an empty `usbnet/auto` file.

**KUAL and MRPI are not needed.** On 5.3.7.3 the packages install through the normal update menu, which avoids KUAL's "unsigned" error entirely. The Wi-Fi-only setting also avoids the Windows RNDIS driver problem. Both are choices I assembled from the sources below **[I]**; the individual steps are documented.

**Confidence:** high that this is the right jailbreak and that it runs on a Touch at 5.3.7.3; medium on the exact combination of steps 4 to 7, which I did not find one person reporting end to end on this model.

## Per-firmware route

Amazon calls this device "Kindle Touch (4th Generation)"; hackers call it K5 or KT. Amazon's own table gives the update path, with 5.3.7.3 as the last version ([Amazon][amzprev]) **[P]**. All three files below still answered on Amazon's server on 30 December 2026.

| On the Kindle now | What to do | Notes |
|---|---|---|
| **5.3.7.3** | Jailbreak directly | The jailbreak covers 5.0.x to 5.4.4.2 ([NiLuJe][jb]) **[P]**. A Touch owner on 5.3.7.3 saw the success message in May 2025 ([post 2849][p2849]) **[A]** |
| 5.3.2, 5.3.2.1, 5.3.7, 5.3.7.1, 5.3.7.2 | Install [5.3.7.3][fw5373], then jailbreak | Direct jailbreak is also supported. Updating first gives one known target **[I]** |
| 5.1.0, 5.1.1, 5.1.2 | [5.3.2.1][fw5321], then 5.3.7.3, then jailbreak | **Update before jailbreaking** **[I]**; see "error U006" below |
| Before 5.1.0 | [5.1.0][fw510], 5.3.2.1, 5.3.7.3, then jailbreak | Install one file at a time; Amazon says several at once will fail |

- MD5 of the official 5.3.7.3 file: `5f6ebc4dc9ff5c3c37882c74748bc248`. The [FTVDB firmware database][ftvdb] and the ETag from Amazon's server agree.
- From 5.3.7 on, each update is a complete system image that wipes a jailbreak unless the "bridge" is installed ([ixtab][ixtab537]) **[P]**. So always update first and jailbreak second.
- **Ignore these for this model:** WinterBreak (the Touch owner above tried it and nothing happened), the factory-image method for newer Kindles, and the old `data.tar.gz`, `jailbreak.mp3` and manual fastboot methods still listed on the [wiki][wiki]. The wiki's version advice predates NiLuJe's current package, whose first post covers the whole range.

## Packages and current sources

Everything NiLuJe makes is linked from the first post of the [Snapshots thread][snap]. The links marked "live" returned HTTP 200 on 30 December 2026 (headers only, nothing downloaded).

| Order | Package | File to use | Status |
|---|---|---|---|
| 1 | K5 JailBreak 1.16.N (Apr 2024) | `kindle-5.4-jailbreak.zip` inside `kindle-jailbreak-1.16.N-r19426.tar.xz` | live |
| 2 | Rescue Pack 20180530.N | from `kindle-rp-20180530.N-r18920.tar.xz` | live |
| 3 | USBNetwork 0.22.N (Nov 2023) | `Update_usbnet_0.22.N_install_touch_pw.bin` | live; file name per [a Paperwhite 1 guide][seamoce] **[A]** |
| optional | 2025 developer certificates | `Update_mkk-20250419-k5-ALL_keystore-install.bin`, from [NiLuJe's post][devcerts] | attachment; a user reports it [needs a forum login][p1483] |
| optional | KUAL 2.7.37 (Apr 2025) | `KUAL-KDK-2.0.azw2`, into `documents` | live |
| optional | MRPI 1.7.N | `extensions` and `mrpackages` folders | live |

- NiLuJe publishes **no MD5** for the jailbreak, USBNetwork, KUAL or MRPI files (listed as "N/A"), so their integrity cannot be checked against a published value **[P]**.
- **Do not add the Coward's Rescue Pack.** It sends the Kindle to diagnostics whenever it boots with USB power connected ([author][crp]) **[P]**, which is wrong for a display that is charged and restarted.
- The "hotfix" is for devices that updated past 5.6 or came from a factory jailbreak ([NiLuJe][hotfix]) **[P]**. We do not need it on 5.3.7.3.

**Why the normal update menu is enough:** NiLuJe says MRPI is *required* only on 5.5.x and later ([jailbreak thread][jb]), and the USBNetwork README allows "either using MRPI, or the Update Your Kindle menu entry" ([README][usbreadme]) **[P]**. The same README warns: **do not reboot with a custom `.bin` still in the USB root.**

## Known failures

### "Update Your Kindle" is greyed out

NiLuJe's own answer ([FAQ][jb]) **[P]**:

1. Make sure you copied what is *in* the zip, not the zip.
2. Remove the jailbreak files and any other `.bin` in the root.
3. Restart the Kindle, then copy the files again. The updater can crash and stop noticing new files.

Also check:

- Remove any `update.bin.tmp.partial` file or folder first; the KindleModding guide says such leftovers stop its package installing ([guide][kmhotfix]) **[W]**.
- An unresolved case exists on exactly our version: a Touch owner on 5.3.7.3 reported it greyed out in October 2025 and asked whether registration was needed. Nobody answered ([post 2857][p2857]) **[A]**.
- Registration is probably not needed: another Touch owner whose Kindle could not register still completed the Kubrick-and-update path ([thread][feather]) **[A]**.

### Error U006, or stuck on 5.1.x

Several Touch owners on 5.1.x could not install 5.3.2.1 **after** jailbreaking ([one][mrnewbie], [another][jayrad]) **[A]**. One suspected the changed certificates; the cause is not confirmed. One owner stuck on 5.1.2 got to 5.3.7.3 by restoring with Kubrick first ([thread][feather]) **[A]**. This is why the table says to update before jailbreaking.

### KUAL: "not signed by an authorised developer"

- Cause: the certificate KUAL relied on expired in April 2025. NiLuJe rebuilt KUAL and posted a new certificate package ([post][devcerts]) **[P]**. The jailbreak file itself dates from 2024.
- Fix on our exact setup: after the jailbreak, install the `20250419-k5` certificate package through Update Your Kindle, then open KUAL 2.7.37. The Touch owner on 5.3.7.3 replied "it worked indeed" ([fix][p2850], [reply][p2851]) **[A]**.
- Second choice: the [KindleModding Universal Hotfix][unihotfix] (2.5.0, May 2026), whose release notes say its new keys do not expire. Its build script targets the whole `kindle5` family ([source][unibuild]) **[P]**, and it fixed a Paperwhite 1 ([posts 2865 and 2866][p2866]) **[A]**. I found no report on a Touch, and its README says broad device testing is still needed.
- On an unregistered Kindle 4, turning Wi-Fi on erased the certificate again ([report][p1434]); a user made an extension that [blocks Amazon's servers][hosts] **[A]**. Unknown on the Touch. **The display should therefore not depend on KUAL** **[I]**.
- `;log mrpi` doing nothing is a common complaint, including from the same Touch owner. Skipping MRPI avoids it.

## SSH

How USBNetwork behaves, read from a [public copy of its source][usbsrc] (version 0.21.N; ours is 0.22.N) **[P]**:

| Setting | Effect |
|---|---|
| Defaults | SSH over USB only, Kindle at `192.168.15.244`, **any password accepted** |
| `USE_WIFI="true"` | Opens port 22 on Wi-Fi and starts checking passwords and keys |
| `USE_WIFI_SSHD_ONLY="true"` | Runs only the SSH server; USB stays a normal drive |

A [Paperwhite 3 write-up][kindlelab] confirms the same behaviour in 0.22.N **[A]**.

### Over Wi-Fi (recommended)

- **You need a key.** From firmware 5.3 the root account is locked, so "no amount of password guessing will help you" over Wi-Fi ([README][usbreadme]) **[P]**. Put the OpenSSH public key in `usbnet/etc/authorized_keys` *before* switching to Wi-Fi mode.
- `;711` in the search bar shows the Kindle's Wi-Fi address ([wiki][wiki]) **[W]**. Reserve that address in the router.
- Toggle with the cable **unplugged**; it refuses while plugged in ([guide][seamoce]) **[A]**.
- Because USB stays a drive, a mistake in the config can still be fixed over the cable. That is what makes this safer than USB network mode **[I]**.
- The README advises testing SSH over USB before changing settings. Our route skips that test on purpose, relying on the point above **[I]**.
- The [source tree][usbtree] includes ready-made SSH host keys, so the host key may be identical on every install **[I]**. Acceptable on a home LAN; do not expose it to the internet.

### Over USB

1. With the cable unplugged, type `;un`, then plug in.
2. Set the PC's new network adapter to `192.168.15.201`, mask `255.255.255.0`.
3. `ssh root@192.168.15.244`, any password ([wiki][usbwiki]).
4. Type `;un` again to get the USB drive back. If the drive "disappears", this is usually why ([example][famewolf]).

### SSH at boot

An empty file `usbnet/auto` starts it at boot. The wiki says not to have the cable plugged in while it boots that way ([wiki][wiki]) **[W]**. Enable it only after normal use is proven.

## Blocking Amazon updates

- **5.3.7.3 is the last version** in [Amazon's table][amzprev], and Amazon says these devices can no longer connect to its services ([Amazon][amz2012]) **[P]**. The risk of a forced update is now very low.
- **Still add the blocker.** An empty *folder* named `update.bin.tmp.partial` in the USB root occupies the download name. It works on firmware before 5.6 ([post][blocker], [wiki][wiki]) **[W]**. Delete it when you want to install something yourself.
- The [BackDoorLock][bdl] hack also works on the Touch, by ignoring update notices. Not needed on top of the folder **[I]**.

## Recovery from a soft brick

The Touch is one of the easier Kindles to rescue: its processor has a USB recovery mode that works even when the system does not start ([wiki][wiki]) **[W]**.

### Prepare before step 2 of the route

- The official 5.3.7.3 file, checked against the MD5 above.
- The Rescue Pack.
- [Kubrick][kubrick] 3.6: `kubrick-k4-k5.zip` (481 MB) and `kubrick-usb-base.zip`. ixtab's Yandex links still open; the old mirrors are dead.
- **A computer that can run Kubrick.** This is the real gap; see below.

### Try in this order

1. **Charge on a wall charger, up to 20 hours.** Many "bricked" Kindles only had a flat battery ([geekmaster][simple]) **[P]**. Then hold the power button for a long restart.
2. **USB drive still appears:** put an empty file `ENABLE_DIAGS` in the root and restart into diagnostics. With the Rescue Pack, choose N, U, Z, X, wait about 20 seconds, and connect to `192.168.15.244` as `root` with password `mario` ([ixtab][rescue], [ixtab][ixtabimages]) **[P]**. From there the main system can be repaired. This needs USB networking on the PC.
   - Leaving diagnostics: S, X, D, D, Q ([wiki][wiki]).
   - Never delete `diagnostic_logs/device_info.xml` while in diagnostics; the wiki says it makes rebooting difficult.
3. **Does not start, no USB drive:** enter USB recovery mode. Hold power until the light goes off, also hold **Home**, release power, then release Home ([geekmaster][selectboot]) **[P]**. Then run Kubrick.
4. **Kubrick** installs a clean **5.1.2** and an SSH-enabled diagnostics system. It can also be told to install only the jailbreak and leave the main system alone ([ixtab][ixtab537]) **[P]**. Afterwards update 5.3.2.1 → 5.3.7.3 and start again.
5. **Last resort:** an empty file `DO_FACTORY_RESTORE` in the root. Confirmed on Touch 5.3.x; it wipes settings and storage, not the system ([ixtab][frestore]) **[P]**. It counts as a factory reset, so Amazon's warning applies.

A dead flash chip or battery cannot be fixed by any of these.

### The Kubrick problem

- Original 3.6 is built on a very old Linux and often fails on modern PCs. Users report success on machines from around 2010; its author advises an older computer without USB 3 ([thread][kubrick82]) **[A]**.
- A [new UEFI build][newkubrick] from August 2026 boots on modern PCs, and its author tested it on a Touch. But two Touch owners report that the flashing step finishes in seconds without flashing, the latest on 30 December 2026 **[A]**. One of them says the original version did flash properly on a very old laptop. **Do not rely on the new build yet.**
- The source of ready-made repair images, `ixtab.tk`, no longer exists (the name does not resolve).

## Undoing everything

**Back to the normal Kindle screen:** stop our display script and restart. The jailbreak itself only adds a certificate and leaves the reader working ([wiki][wiki]) **[W]**. This is enough for everyday use.

**Removing the hacks, without a factory reset:**

1. Turn SSH off with `;un`. Create an empty file `usbnet/uninstall`, then run `Update_usbnet_…_uninstall.bin`. Without that file the uninstaller leaves its folder behind ([source][usbuninst]) **[P]**.
2. Run the uninstallers for anything else added, then `update_jailbreak_*_uninstall.bin` last ([wiki][wiki]) **[W]**. I did not confirm that file is inside the 1.16.N archive.
3. Delete the update blocker folder.
4. To be thorough, reinstall the official 5.3.7.3 file, which replaces the whole system partition. I did not find proof that the Touch accepts the version it already has; KindleModding's general guide says same-or-newer is fine ([guide][unjb]) **[W]**.

The guides' "complete" method ends with a factory reset. **Skip it on this device** because of Amazon's warning. Owners do run Touches unregistered, so a reset may not be fatal, but I could not confirm that setup can be finished without registering.

## What is different on Windows 11

| Topic | What to know |
|---|---|
| Unpacking | `.tar.xz` needs 7-Zip or WinRAR. Tools that "fix" line endings, such as WinZip, break the files ([NiLuJe][snap]) **[P]** |
| Odd file name | The package relies on a file named like `Update_jb_$(cd mnt && cd us && sh jb.sh).bin` ([a repack's source][jbsrc]). Windows allows it. Do not rename it, and check that no copy became `… (1)` |
| Line endings | Keep `usbnet/etc/config` in LF. Its script strips Windows line endings, but the file's own notes still demand Unix ones ([source][usbsrc]) |
| Ejecting | Use "Eject" and unplug before opening the update menu |
| USB networking | The weak point. The Kindle can appear as a **COM port** instead of a network adapter: seen on Windows 10 ([Marco77][rndis]), and one Paperwhite user had no adapter on Windows 11 either ([thread][n0de]) **[A]** |
| RNDIS fix | Windows has an RNDIS driver, but a device needs an INF file pointing to it ([Microsoft][msinf]) **[P]**. The forum fix installs a stranger's signing certificate as administrator; its author himself warns against running untrusted scripts. **Avoid it** |
| Better option | Use SSH over Wi-Fi. If USB networking is needed for recovery, plug the Kindle into a Linux machine or a Linux live USB **[I]** |
| Login refused | Windows' OpenSSH may reject old RSA signatures. OpenSSH 8.8 and later need `HostkeyAlgorithms +ssh-rsa` and `PubkeyAcceptedAlgorithms +ssh-rsa` for such hosts ([OpenSSH][ossh]) **[P]**. A Paperwhite 1 guide needed this; an ed25519 key worked on a Paperwhite 3 with 0.22.N |
| Fastboot and MfgTool | Windows versions exist but need extra drivers; ixtab needed about five hours to get them working ([post][ixtabwin]) **[P]** |

## Open questions

1. **Exact firmware**, still to be read from the device (issue #2).
2. **Is there an old PC that boots Kubrick 3.6?** Test that it reaches the wizard before jailbreaking. Without one, the deepest recovery step is unproven for us.
3. **The greyed-out menu on 5.3.7.3** has one unanswered report. If NiLuJe's restart advice fails, the fallback is Kubrick in jailbreak-only mode.
4. **Does the Touch lose Wi-Fi or certificates when it cannot reach Amazon?** Relevant to the sleep and wake research (issue #4). One Touch weather project creates an empty `WIFI_NO_NET_PROBE` file, apparently to skip the internet check ([project][ichebyki]) **[A]**.
5. **Can a reset Touch be set up without registering?** Unverified; avoid needing to know.
6. **Contents of the 1.16.N and 0.22.N archives** (uninstaller, exact file names). Check on download.

[amz2012]: https://digprjsurvey.amazon.com/csad/help/node/TRXsYxKJr4WTdsVs2P
[amzreset]: https://digprjsurvey.amazon.com/csad/help/node/G4EWAYLEKM2UGFAC
[amzprev]: https://digprjsurvey.amazon.com/csad/help/node/GX3VVAQS4DYDE5KE
[fw5373]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/update_kindle_5.3.7.3.bin
[fw5321]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/Update_kindle_5.3.2.1.bin
[fw510]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/Update_kindle_5.1.0.bin
[ftvdb]: https://github.com/FTVDB/FTVDB/blob/HEAD/database/firmware/com.lab126.eink.yoshi.os.json
[snap]: https://www.mobileread.com/forums/showthread.php?t=225030
[jb]: https://www.mobileread.com/forums/showthread.php?t=186645
[hotfix]: https://www.mobileread.com/forums/showpost.php?p=3004892
[devcerts]: https://www.mobileread.com/forums/showpost.php?p=4506164
[ixtab537]: https://www.mobileread.com/forums/showthread.php?t=218613
[wiki]: https://wiki.mobileread.com/wiki/Kindle_Touch_Hacking
[usbwiki]: https://wiki.mobileread.com/wiki/USBNetwork
[p2849]: https://www.mobileread.com/forums/showthread.php?p=4509444
[p2850]: https://www.mobileread.com/forums/showthread.php?p=4509444
[p2851]: https://www.mobileread.com/forums/showthread.php?p=4559083
[p2857]: https://www.mobileread.com/forums/showthread.php?p=4559083
[p2866]: https://www.mobileread.com/forums/showthread.php?t=186645&page=192
[famewolf]: https://www.mobileread.com/forums/showpost.php?p=4583580
[p1483]: https://www.mobileread.com/forums/showthread.php?t=225030&page=99
[p1434]: https://www.mobileread.com/forums/showthread.php?p=4531901
[jayrad]: https://www.mobileread.com/forums/showthread.php?p=4531901
[mrnewbie]: https://www.mobileread.com/forums/showthread.php?p=4551951
[feather]: https://www.mobileread.com/forums/showthread.php?p=4584133
[hosts]: https://www.mobileread.com/forums/showpost.php?p=4545829
[seamoce]: https://github.com/seamoce/kindle-ha-dashboard/blob/HEAD/docs/jailbreak-pw1.md
[kindlelab]: https://github.com/gusthanks/kindlelab/blob/HEAD/docs/03-usbnetwork-ssh.md
[ichebyki]: https://github.com/ichebyki/kindle-touch-weather
[unihotfix]: https://github.com/KindleModding/Hotfix/releases/latest
[unibuild]: https://github.com/KindleModding/Hotfix/blob/HEAD/build.sh
[kmhotfix]: https://kindlemodding.org/jailbreaking/Legacy/post-jailbreak/setting-up-a-hotfix/
[unjb]: https://kindlemodding.org/jailbreaking/faq/unjailbreaking.html
[crp]: https://www.mobileread.com/forums/showthread.php?t=232507
[rescue]: https://www.mobileread.com/forums/showpost.php?p=2290044
[usbreadme]: https://github.com/knc1/USBnetworking/blob/HEAD/USBNetwork/README_FIRST.txt
[usbsrc]: https://github.com/knc1/USBnetworking/blob/HEAD/USBNetwork/src/usbnet/bin/usbnetwork
[usbtree]: https://github.com/knc1/USBnetworking/tree/HEAD/USBNetwork/src/usbnet/etc
[usbuninst]: https://github.com/knc1/USBnetworking/blob/HEAD/USBNetwork/src/uninstall.sh
[jbsrc]: https://github.com/dsmid/kindle-pw2-l10n-cs/tree/HEAD/kindle-5.4-jailbreak
[blocker]: https://www.mobileread.com/forums/showpost.php?p=2863041
[bdl]: https://www.mobileread.com/forums/showthread.php?t=205666
[kubrick]: https://www.mobileread.com/forums/showthread.php?t=206064
[kubrick82]: https://www.mobileread.com/forums/showthread.php?t=206064&page=82
[newkubrick]: https://www.mobileread.com/forums/showthread.php?t=374886
[simple]: https://www.mobileread.com/forums/showthread.php?t=170929
[selectboot]: https://www.mobileread.com/forums/showthread.php?t=169645
[ixtabimages]: https://www.mobileread.com/forums/showpost.php?p=2202022
[ixtabwin]: https://www.mobileread.com/forums/showpost.php?p=2148818
[frestore]: https://www.mobileread.com/forums/showthread.php?t=223067
[rndis]: https://www.mobileread.com/forums/showpost.php?p=3283986
[n0de]: https://www.mobileread.com/forums/showthread.php?p=4258871
[msinf]: https://learn.microsoft.com/en-us/windows-hardware/drivers/network/remote-ndis-inf-template
[ossh]: https://www.openssh.org/txt/release-8.8

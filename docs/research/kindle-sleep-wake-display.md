# How a Kindle Touch sleeps, wakes on a timer and shows an image

Research for issue #4, December 2026. Source reading only: nothing here has been run on our Display.

Evidence labels:

- **[Touch]**: reported by someone using a 2011 Kindle Touch (K5), or code aimed at that model.
- **[Other]**: known only for the model named.
- **[Code]**: read in source code that covers the Touch.
- **[Inference]**: my conclusion, not a source's.

Forum trap: owners also call the 7th and 8th generation Basic a "Kindle Touch" (KT2, KT3). Those are different hardware and are marked [Other] here.

## Recommended approach

One Update is possible on this model, landscape included. Two sleep methods have worked on a Touch:

| | A. Direct suspend (try first) | B. Through `powerd` (fallback) |
|---|---|---|
| How | Stop the Kindle interface, set the alarm with `rtcwake` on `/dev/rtc1`, write `mem` to `/sys/power/state` | Leave the interface running, let it reach "Ready to suspend", then set `rtcWakeup` |
| Touch evidence | One user, one-minute sleeps, firmware not stated | Several users, including a landscape weather display |
| Awake per Update | Only as long as our script needs | At least about 65 seconds |
| Competes with | Little: the interface is stopped | The interface, which also draws and also sets the one timer |
| Extra software | None | The "screensavers hack" (`linkss`) |

B has the stronger Touch evidence. I still suggest trying A first because it should use less battery and leaves nothing else drawing on the screen. If A fails the first tests below, switch to B without spending long on it.

Use for either method:

- **Wi-Fi:** turn it off before sleep and on again after waking. Do not expect it to reconnect by itself.
- **Image:** PNG, 600 wide x 800 high, 8-bit greyscale, no alpha, not interlaced, using 16 grey levels. The Renderer draws 800x600 landscape and rotates it.
- **Display:** `eips -f -g file.png`, a full flashing redraw on every Update. No extra tool is needed.
- **Schedule:** the Renderer tells the Display how many seconds to sleep. The Kindle then needs no time zone or accurate clock.

### Illustrative sketch of one Update (method A)

**UNTESTED. An illustration, not an install script.** The address, header name and timings are placeholders for #10 and #8 to settle. Do not start it on boot until the tests below pass. The file must have LF line endings.

```sh
#!/bin/sh
# UNTESTED SKETCH
URL="http://RENDERER:PORT/screen.png"
DIR=/tmp/kindle-weather          # RAM, so no wear and no USB-drive conflicts
FALLBACK=7200                    # sleep length if the Renderer is unreachable

mkdir -p "$DIR"
trap "" TERM                     # stopping the interface sends SIGTERM to its children
stop lab126_gui
sleep 2
trap - TERM
lipc-set-prop com.lab126.powerd preventScreenSaver 1
lipc-set-prop com.lab126.blanket unload splash
lipc-set-prop com.lab126.blanket unload screensaver

while true; do
    # 1. Wi-Fi on, wait at most 45 s
    lipc-set-prop com.lab126.cmd wirelessEnable 1
    n=0
    while [ "$(lipc-get-prop com.lab126.wifid cmState)" != "CONNECTED" ] && [ $n -lt 45 ]; do
        sleep 1; n=$((n + 1))
    done

    # 2. Download beside the old file; replace it only on success
    batt=$(lipc-get-prop com.lab126.powerd battLevel)
    next=$FALLBACK
    if curl -s -f -m 20 -D "$DIR/head" -o "$DIR/new.png" "$URL?battery=$batt"; then
        mv "$DIR/new.png" "$DIR/screen.png"
        s=$(sed -n 's/^X-Next-Update-Seconds: *\([0-9][0-9]*\).*/\1/p' "$DIR/head")
        [ -n "$s" ] && next=$s
        lipc-set-prop com.lab126.cmd wirelessEnable 0
        /usr/sbin/eips -f -g "$DIR/screen.png"     # 3. full redraw
        sleep 3                                     # let the panel finish
    else
        lipc-set-prop com.lab126.cmd wirelessEnable 0
        # keep the old Screen; the Stale mark is decided in #10
    fi

    # 4. Sleep. Never suspend unless the alarm was accepted.
    if rtcwake -d /dev/rtc1 -m no -s "$next"; then
        echo mem > /sys/power/state                 # blocks here until wake-up
    else
        sleep "$next"
    fi
done
```

Known gaps in the sketch: a power-button press also ends the sleep and causes an early Update; there is no logging; there is no lower or upper limit on `next`.

To return to the normal Kindle by hand: kill the script, set `preventScreenSaver 0`, run `lipc-set-prop com.lab126.blanket load screensaver`, turn Wi-Fi on, then `start lab126_gui`. A reboot does the same as long as nothing starts the script on boot.

## Wake-up timer

**The Touch has two clocks, and only `rtc1` can wake it. [Touch]**

- `rtc0` has no `wakealarm` file and `rtc1` does ([listing from a K5](https://www.mobileread.com/forums/showthread.php?t=109447); [same on 5.3.7.3](https://www.mobileread.com/forums/showthread.php?p=3859491)).
- Scripts written for other Kindles use `rtc0` and fail on a Touch with "nonexistent directory" ([Touch owner, post 40](https://www.mobileread.com/forums/showthread.php?t=236104&page=3)).
- kindle-dash writes to `/sys/devices/platform/mxc_rtc.0/wakeup_enable` ([source](https://github.com/pascalw/kindle-dash/blob/c83842e7561340e902812f358481f689cdec24a4/src/dash.sh)). It is tested only on a Kindle 4. **[Other]** Do not copy it.

**Method A: `rtcwake`. [Touch]** An owner of a Touch B011 could not get `echo` into `wakealarm` to work, but this slept for a minute and came back, even with Wi-Fi left on ([post 34](https://www.mobileread.com/forums/showthread.php?t=235821&page=3)):

```sh
rtcwake -d /dev/rtc1 -m no -s 60
echo "mem" > /sys/power/state
```

The post says `rtcwake` is already installed. FBInk's device table lists 0x11 among the Touch models ([source](https://github.com/NiLuJe/FBInk/blob/c5235d1ba7d6b939924cca2508ec91f2e15eec03/fbink_device_id.c#L71)). The firmware version is not given, and no sleep longer than a minute is reported.

Another Touch owner found that an `rtcwake` script worked while the Kindle was "active" but stopped after the power button put it to sleep ([post 40](https://www.mobileread.com/forums/showthread.php?t=236104&page=3)). That fits method A, which keeps `powerd` out of the screensaver state, but it is a warning not to mix the two methods.

**Method B: `powerd`. [Touch]**

- The states are Active (10 minutes), Screen Saver (1 minute), Ready to suspend (5 seconds), then sleep ([measured on a Touch](https://www.mobileread.com/forums/showthread.php?t=221497)).
- `rtcWakeup` takes seconds from now and must be set during "Ready to suspend". "Checked and works" on a Touch running 5.1.2 ([posts 3 and 4](https://www.mobileread.com/forums/showthread.php?t=229583)). KOReader's Kindle code states the same rule ([source](https://github.com/koreader/koreader/blob/7552b8f6de82f964fe58d04fe79576fda8731126/frontend/device/kindle/powerd.lua)).
- Working Touch code waits for the `readyToSuspend` event, then sets the property ([post 63](https://www.mobileread.com/forums/showthread.php?t=236104&page=5)). It is packaged in [poja1993/onlinescreensaver](https://github.com/poja1993/onlinescreensaver), which another K5 owner called the only version that worked for them ([post 141, December 2025](https://www.mobileread.com/forums/showthread.php?t=236104&page=10)). [ichebyki/kindle-touch-weather](https://github.com/ichebyki/kindle-touch-weather/blob/627360a6a74a6d6fbccefb4be8e8ca0f1c4811d5/kindle/my-screen-saver.sh) uses the same method.
- **It has also failed on a Touch.** An owner on 5.3.7.3 set the property in the right state and the Kindle did not wake ([post 14](https://www.mobileread.com/forums/showthread.php?p=3859491)). The thread ends without a solution. Another person got no updates from sleep on a K5 ([post 83](https://www.mobileread.com/forums/showthread.php?t=236104&page=6)).
- The interface sets the same single timer. On an ad-supported Touch it set a wake-up about 24 hours ahead ([post 4](https://www.mobileread.com/forums/showthread.php?t=229583)).
- "Ready to suspend" is reportedly never reached on USB power, so updates stop while charging ([post 11](https://www.mobileread.com/forums/showthread.php?t=221497); also seen on a KT2).

### Two traps when checking the alarm

I read Amazon's 2.6.31 kernel source in [fread-ink/fread-kernel-k4](https://github.com/fread-ink/fread-kernel-k4/tree/480dcae4bd8b602bc17655400c48d7ae7776a79d). It is the Kindle 4 release with some Kindle 5 files added, and it contains the Touch ("Whitney") board code. I did not find a usable copy of the exact 5.3.7.3 source, so treat both points as very likely rather than certain.

- **An empty `cat /sys/class/rtc/rtc1/wakealarm` does not mean the alarm failed.** The [clock driver](https://github.com/fread-ink/fread-kernel-k4/blob/480dcae4bd8b602bc17655400c48d7ae7776a79d/linux-2.6.31/drivers/rtc/rtc-mc13892.c#L133) never marks an alarm as enabled, and the [`wakealarm` file](https://github.com/fread-ink/fread-kernel-k4/blob/480dcae4bd8b602bc17655400c48d7ae7776a79d/linux-2.6.31/drivers/rtc/rtc-sysfs.c#L116) prints only enabled alarms. Two people saw this empty result ([posts 42 and 43](https://www.mobileread.com/forums/showthread.php?t=236104&page=3)). Scripts that read the value back to check it will report false failures. **[Code] [Inference]**
- **`echo 0 > wakealarm` may set an alarm 5 minutes ahead instead of clearing it.** The kernel passes "now + 300 seconds, disabled", and this driver ignores "disabled". **[Code] [Inference]**

Also, [`/proc/driver/rtc`](https://github.com/fread-ink/fread-kernel-k4/blob/480dcae4bd8b602bc17655400c48d7ae7776a79d/linux-2.6.31/drivers/rtc/rtc-proc.c) shows only `rtc0`, so it says nothing about our alarm. The only reliable test is whether the Kindle wakes.

## Wi-Fi

- `lipc-set-prop com.lab126.cmd wirelessEnable 1` (or `0`) switches Wi-Fi like the menu does **[Touch]** ([wiki](https://wiki.mobileread.com/wiki/Kindle_Touch_Hacking)).
- `lipc-get-prop com.lab126.wifid cmState` returns `CONNECTED` when ready. The Touch weather project switches Wi-Fi on, polls this once a second, downloads, then switches off **[Touch]** ([source](https://github.com/ichebyki/kindle-touch-weather/blob/627360a6a74a6d6fbccefb4be8e8ca0f1c4811d5/kindle/my-screen-saver.sh)).
- **Toggle it on every Update. [Other: PW2]** Detailed notes from a Paperwhite 2 say the radio is off after a timer wake although `wirelessEnable` still reads `1`, and reconnect requests are discarded in the Screen Saver state. Only switching `wirelessEnable` off and on worked, taking 5 to 8 seconds ([notes](https://codeberg.org/cryptomilk/kndl-online-screensaver/src/branch/main/KNDL.md)). A PW3 owner reached the same fix ([post 74](https://www.mobileread.com/forums/showthread.php?t=236104&page=5)).
- **Set a time limit.** One Touch owner raised the network timeout to 59 seconds as part of a working setup **[Touch]** ([post 124](https://www.mobileread.com/forums/showthread.php?t=236104&page=9)). I found no measured reconnect time for a Touch.
- **Possible lost route after direct suspend. [Other: KT3]** One script re-adds the default gateway after waking ([source](https://github.com/nicoh88/kindle-kt3_weatherdisplay_battery-optimized/blob/9f6df7f5c9553543c667a9865dd5bfad247ab190/Kindle/weatherscript.sh)). It should not matter if the Renderer is on the same subnet as the Display. A fixed DHCP lease is sensible.
- **Internet check.** By default the Kindle tests for internet access when it joins a network. An empty file named `WIFI_NO_NET_PROBE` on the USB drive turns that off **[Touch]** ([wiki](https://wiki.mobileread.com/wiki/Kindle_Touch_Hacking)). The Touch weather project requires it.
- **Use plain HTTP on the LAN.** A Touch owner on 5.3.7.3 could not fetch HTTPS with the built-in `wget` ([posts 1 to 6](https://www.mobileread.com/forums/showthread.php?p=3859491)). Touch projects use both `wget` (ichebyki) and `curl` (poja1993) over HTTP.

## Image format and display tools

**Format**

- The panel is 600x800 in portrait. The framebuffer is 8 bits per pixel. Rows are 608 bytes long in the normal system, with 8 hidden, though 600 is reported in some modes **[Touch]** ([posts](https://www.mobileread.com/forums/showthread.php?p=1883464); [more](https://www.mobileread.com/forums/showthread.php?p=1981576)). This matters only when writing raw pixels. Send a 600-wide PNG.
- The Touch weather project's PNG files are 600x800, 8-bit greyscale, non-interlaced. I checked the file headers ([file](https://github.com/ichebyki/kindle-touch-weather/blob/627360a6a74a6d6fbccefb4be8e8ca0f1c4811d5/server/r-90.png)). **[Touch]**
- Avoid colour, alpha and 16-bit files. A PW2 owner reports RGB images were stretched and 16-bit files crashed the device **[Other: PW2]** ([post 86](https://www.mobileread.com/forums/showthread.php?t=236104&page=6)).
- **16 grey levels are real, not 256.** A Touch screen dump held only 0x00, 0x11 ... 0xFF ([discussion](https://www.mobileread.com/forums/showthread.php?p=2188252)). **[Touch]** Have the Renderer reduce to those 16 values and do any dithering, so the result is predictable.

**Orientation**

- The Touch offers no landscape framebuffer mode ([comment in FBInk](https://github.com/NiLuJe/FBInk/blob/c5235d1ba7d6b939924cca2508ec91f2e15eec03/fbink.c#L4938)), so the Renderer must rotate. **[Code]**
- Landscape by rotation is proven: [photo of a Touch showing it](https://github.com/ichebyki/kindle-touch-weather/blob/627360a6a74a6d6fbccefb4be8e8ca0f1c4811d5/1681903587854.jpg). That image is rotated 90 degrees clockwise, which puts the "kindle" logo on the viewer's left and the home button on the right. Rotate the other way for the opposite. **[Touch]**

**Tools**

- `eips` is built in. `-g` shows a PNG or JPG, `-f` requests a full update, and partial is the default ([wiki](https://wiki.mobileread.com/wiki/Eips)). Touch projects use it. **[Touch]**
- [FBInk](https://github.com/NiLuJe/FBInk) supports the Touch explicitly and offers more control and better errors. It is worth adding only if `eips` misbehaves or the Kindle must draw text itself. **[Code]**

**Full or partial redraw.** Use `-f` every time. A partial redraw is quicker but leaves traces of the old picture; the Touch photo above shows a ghost of an earlier temperature, and that script clears the screen twice and then draws without `-f`. KT3 and Kindle 4 projects do a full redraw only every few updates because they update much more often. With 8 Updates a day, one flash each is a small cost. **[Inference]**

## Keeping the picture up during sleep

E-ink holds its image without power, so the only risk is other software drawing over it.

- **Method A.** Stop the interface, set `preventScreenSaver 1`, and unload the `splash` and `screensaver` modules of `blanket`, the service that draws those screens. KOReader unloads both when it runs with the interface stopped, in code shared with the Touch ([source](https://github.com/koreader/koreader/blob/7552b8f6de82f964fe58d04fe79576fda8731126/frontend/device/kindle/device.lua#L367)). KOReader first announces a fake "framework started" flag, which the sketch does not do. If a splash screen appears, look there first. **[Code]**
- `preventScreenSaver 1` works on a Touch but also stops normal automatic sleep ([posts 6 to 8](https://www.mobileread.com/forums/showthread.php?p=1976504)). That is fine for method A, which sleeps by itself, and wrong for method B. **[Touch]**
- Unloading the screensaver modules keeps the last page visible while a Touch sleeps normally (same thread). Ad-supported units load `ad_screensaver` instead, so check which one is loaded. One tester reported faster battery drain afterwards, cause unknown. **[Touch]**
- **Method B.** The screensaver is drawn once on entering that state; the script then draws over it with `eips` and also replaces the `linkss` screensaver file. The Touch file name is `bg_xsmall_ss00.png` ([poja1993](https://github.com/poja1993/onlinescreensaver)). **[Touch]**

## Stopping and restoring the normal interface

- On 5.x, KOReader runs `stop lab126_gui`, waits 1.25 seconds, and later runs `start lab126_gui`. The stop sends SIGTERM to programs launched from it, so the script must ignore that signal briefly ([source, line 225](https://github.com/koreader/koreader/blob/7552b8f6de82f964fe58d04fe79576fda8731126/platform/kindle/koreader.sh#L225)). **[Code]**
- Leave `powerd` running. The KT3 author found that stopping it broke battery readings, and that stopping the whole `lab126` job broke Wi-Fi ([source](https://github.com/nicoh88/kindle-kt3_weatherdisplay_battery-optimized/blob/9f6df7f5c9553543c667a9865dd5bfad247ab190/Kindle/weatherscript.sh)). **[Other: KT3]** Older weather projects stop `powerd`; do not copy that.
- Turning the screensaver off lasts only until the next reboot ([wiki](https://wiki.mobileread.com/wiki/Kindle_Touch_Hacking), for the `~ds` search command, which sets the same property), so rebooting is a clean way back as long as nothing runs at startup.
- If the Kindle does not respond, hold the power button for 20 to 30 seconds. That figure comes from the KT3 project; the Touch wiki describes holding it until the light goes off.
- A bad startup script has left a Touch stuck on a "Repair Needed" screen. The owner had to reset a counter in `/var/local/upstart/lab126_gui.restarts` ([thread](https://www.mobileread.com/forums/showthread.php?p=1894447)). **[Touch]** That is why autostart comes last. I do not know whether our own `stop` and `start` of `lab126_gui` raises that counter, so check the file during testing. Recovery itself belongs to #3.

## Reading the battery

Any of these work; the first matches what KOReader uses:

- `lipc-get-prop com.lab126.powerd battLevel` gives a percentage. The Touch weather project uses it. **[Touch]**
- `gasgauge-info -c` (percent), `-v` (voltage), `-l` (current, negative when discharging), `-m` (mAh) ([Touch output](https://www.mobileread.com/forums/showthread.php?t=182872)). **[Touch]**
- `/sys/devices/system/yoshi_battery/yoshi_battery0/battery_capacity`, the path KOReader sets for the Touch ([source](https://github.com/koreader/koreader/blob/7552b8f6de82f964fe58d04fe79576fda8731126/frontend/device/kindle/device.lua#L1306)). The value includes a `%` sign. **[Code]**

For #8, log percent, voltage and mAh together: one percent is coarse. The battery driver polls every 20 seconds, so a reading taken straight after waking may be old. Read it late in the Update. **[Code] [Inference]**

## Clock drift

- I found no measured drift for a Touch.
- During sleep the system clock is restored from `rtc0` to one-second precision ([kernel source](https://github.com/fread-ink/fread-kernel-k4/blob/480dcae4bd8b602bc17655400c48d7ae7776a79d/linux-2.6.31/drivers/rtc/class.c#L45)), so repeated sleeps should add little error. **[Code] [Inference]**
- The alarm runs on `rtc1`, a separate clock that may show a different time. Set alarms as "seconds from now", never as a clock time. **[Inference]**
- The Touch corrects its clock with `/usr/sbin/updatetime`, which asks an Amazon time server at most once a day and falls back to a web server's `Date` header. Settings are in `/etc/sysconfig/ntp` ([Touch owner's analysis](https://www.mobileread.com/forums/showthread.php?p=2365523)). **[Touch]** Whether it still runs with the interface stopped, or whether Amazon's server still answers, is unverified.
- A hard reset can lose the date ([Paperwhite thread, with a K5 owner confirming](https://www.mobileread.com/forums/showthread.php?p=2606496)).

Letting the Renderer send the number of seconds until the next Update avoids all of this, including daylight-saving changes. KOReader notes that a `powerd` alarm may fire about 10 seconds early, so the Renderer should not reply "sleep 10 seconds" to a slightly early Display.

## Battery life

Reported figures:

| Device | Use | Result |
|---|---|---|
| Kindle Touch, method B | About 23 updates a day | [5% per 24 hours](https://github.com/ichebyki/kindle-touch-weather), about 20 days **[Touch]** |
| Kindle Touch, 5.3.7.3, new battery | Standby only | [Barely 48 hours](https://www.mobileread.com/forums/showthread.php?t=279300), cause never found **[Touch]** |
| KT3, method A style | 57 updates a day | [30 to 35 days](https://github.com/nicoh88/kindle-kt3_weatherdisplay_battery-optimized) **[Other]** |
| Kindle Basic 2014, method B | Every 8 minutes by day, 30 by night | [About a week](https://github.com/FalconFour/onlinescreensaverPW2) **[Other]** |

The "about 23" is my count from that project's script (3333 seconds between updates, paused from 03:00 to 06:00).

**Rough estimate for 8 Updates a day [Inference].** Inputs: 1420 mAh when new ([secondary source](https://comparisontabl.es/e-readers/kindle-touch/)); about 140 mA while downloading ([Touch owner's reading](https://www.mobileread.com/forums/showthread.php?t=182872)); 0.73 mA asleep, which is the **Kindle 4** value from the [battery driver](https://github.com/fread-ink/fread-kernel-k4/blob/480dcae4bd8b602bc17655400c48d7ae7776a79d/linux-2.6.31/drivers/power/yoshi_battery.c#L67), because I found none for the Touch.

- Asleep: about 1.2% a day.
- Method A, 20 seconds awake: about 0.05% per Update, so about 1.7% a day, or 8 weeks.
- Method B, 70 seconds awake: about 0.2% per Update, so about 2.8% a day, or 5 weeks.

The same sums give about 5.6% a day for the Touch project above, close to its reported 5%. So **a month per charge looks realistic with a healthy battery**. A 2011 battery may hold much less, and the 48-hour report shows a Touch can drain badly for unknown reasons. Only #8 can answer it. If these sums hold, sleep uses more than the Updates under method A, so cutting Updates would gain little.

## What must be tested on the real device

In this order, over SSH, with nothing set to start on boot:

1. **Clocks and tools.** `ls /sys/class/rtc/rtc*/`, `which rtcwake curl wget eips`, `cat /sys/power/state`, `eips -i`.
2. **Picture.** Show a 600x800 grey test image with 16 bars and a corner marker. Check sharpness, grey steps, which way up it is, and that both `-f` and plain redraws work.
3. **Method A, short.** Run the two `rtcwake` commands for 60 seconds, on battery, with USB unplugged. Confirm that it really suspended (SSH drops, `dmesg` shows it) and woke by itself.
4. **Interface stopped.** Repeat with `lab126_gui` stopped. Check that the picture stays, no splash or screensaver appears, Wi-Fi returns, and `start lab126_gui` restores the Kindle. Note `/var/local/upstart/lab126_gui.restarts` before and after.
5. **Method A, long.** Sleep for 2 hours, then for 10 hours overnight. No Touch report covers sleeps this long with method A, so this decides between A and B.
6. **Wi-Fi.** Time from switching on to `CONNECTED` over at least 20 wake-ups, plus the behaviour with the router or Renderer off.
7. **Unplanned events.** Power button during sleep, home button, plugging in the charger, and a flat battery followed by charging.
8. **Clock.** Compare the Kindle's time with the Renderer's at each Update for several days.
9. **Battery.** The #8 run, plus a day of sleep only, to separate sleep drain from Update drain.
10. **Method B** instead, if step 3, 4 or 5 fails.

## What I could not verify

- Method A on 5.3.x, or for longer than a minute, on a Touch.
- Why `rtcWakeup` works for some Touch owners and not others.
- The Touch's real sleep current, clock drift and Wi-Fi reconnect time.
- The exact kernel source of 5.3.7.3. A GitHub repository named as a mirror of it contains only a licence file.
- `powerd`, `eips` and `blanket` are closed source, so their behaviour here comes from users' observations.

# Kindle Weather

Turns an old Kindle Touch into a weather display. The Kindle wakes every two hours, downloads one picture from a small server on your home network, shows it and goes back to sleep. E-ink keeps the picture up without power, so the aim is about a month per charge.

![The Screen on a winter day, in English](docs/images/screen-winter-en.png)

The Polish version on the Kindle itself:

![The Screen on a Kindle Touch, in Polish](docs/images/kindle-photo.jpg)

In a 3D-printed frame ([model on MakerWorld](https://makerworld.com/en/models/3988813)):

![The Kindle Touch in a white 3D-printed frame](docs/images/kindle-frame.jpg)

The text on the Screen can be in Polish (the default) or English: see [Language](#language). Temperatures are in °C and wind is in km/h.

## Status

This is a work in progress. You can copy the parts marked "works" today.

| Part | State |
|---|---|
| Renderer: the server that draws the picture | Works, runs in Docker |
| Jailbreak and SSH on a Kindle Touch 5.3.7.3 | Works, done on one device |
| Kindle script: wake, download, show, sleep | Works on one device, but **does not start on boot yet** |
| Sleep method | A 2-hour sleep works; a 10-hour sleep is **not tested yet** |
| Battery life | **Not measured yet**; first readings suggest 2.5 to 4 weeks with an old battery |

## How it works

```
Open-Meteo  ──forecast──>  Renderer (Docker, home network)  ──PNG over HTTP──>  Kindle Touch
```

The Renderer makes every decision: what to draw, when the next update is, and when the forecast is too old. The Kindle only asks, shows and sleeps, so it needs no time zone or accurate clock.

[`GLOSSARY.md`](GLOSSARY.md) defines the terms used in the code.

## Choose a layout

Four layouts were tried, all shown here with the same forecast. **Only D is built into the Renderer.**

| A: compact classic | B: readable from the sofa |
|---|---|
| ![Layout A](docs/images/layout-a.png) | ![Layout B](docs/images/layout-b.png) |
| Shaded band is night. | Biggest digits, least detail. Shaded band is the part of the day already gone. |

| C: what happens next | D: chosen |
|---|---|
| ![Layout C](docs/images/layout-c.png) | ![Layout D](docs/images/layout-d.png) |
| The next 24 hours in 3-hour steps. Shaded band is night. | Layout A with max/min labels and a clearer font. Made for reading from up to 1 m. |

To compare them with other weather, clone the repo and open [`docs/layouts/index.html`](docs/layouts/index.html) in a browser. The page loads its fonts from Google Fonts.

To use A, B or C, port its drawing function from that file to [`renderer/src/draw.ts`](renderer/src/draw.ts). A and B also need their own font files in `renderer/fonts`, listed in `renderer/src/png.ts`.

### What the marks mean

| Too old, with a low battery | Hard frost |
|---|---|
| ![Marked Screen](docs/images/screen-summer-en.png) | ![Frost Screen](docs/images/screen-frost-en.png) |

- **Black time tag on the curve:** when the forecast was fetched. It is not a clock.
- **"out of date"** ("nieaktualne" in Polish): the forecast is too old to trust.
- **Battery icon:** time to charge. It is hidden otherwise.
- **Dark bars:** rain or melted snow in each hour.

## What you need

**Hardware**

- A Kindle Touch from 2011 (also called K5, or "4th generation" by Amazon). Other models need a different jailbreak, a different image size and probably a different way to sleep.
- A USB cable that carries data, not only power.
- An always-on machine on your home network that can run Docker, such as a home server, NAS or Raspberry Pi. It has only been run on 64-bit x86 so far.
- Wi-Fi the Kindle can join. See [Wi-Fi problems](#wi-fi-problems).
- Optional: a 3D-printed frame, such as [this model on MakerWorld](https://makerworld.com/en/models/3988813).

**Software on your computer**

- Git, and Docker with Compose.
- 7-Zip or another tool that opens `.tar.xz`. Avoid tools that "fix" line endings, such as WinZip: they break the jailbreak files.
- An SSH client, Python 3 and OpenSSL.

You do not need a weather account or API key.

## Step 1: Run the Renderer

1. Clone this repository and go to the Renderer:

   ```sh
   cd kindle-weather/renderer
   cp .env.example .env
   ```

2. Put your latitude and longitude in `.env`. Two decimals are enough. Git ignores this file, so your location stays out of the repository.
3. Start it:

   ```sh
   docker compose up -d --build
   ```

4. Open `http://localhost:8090/screen.png`. You should see today's weather **lying on its side**: the Kindle is used in landscape, but its screen only accepts portrait images.
5. Open `http://RENDERER_IP:8090/screen.png` from another device on your network, with your server's address in place of `RENDERER_IP`. Give the server a fixed address in your router.

There is no password. Keep the Renderer on your home network and do not expose it to the internet.

### Settings

Location comes from `.env`. The others are under `environment` in [`renderer/compose.yml`](renderer/compose.yml).

| Setting | Default | Meaning |
|---|---|---|
| `LATITUDE`, `LONGITUDE` | none, required | Your location |
| `TIME_ZONE` | `Europe/Warsaw` | Only this one has been tested |
| `UPDATE_TIMES` | `06:00,08:00,…,20:00` | Local times when the Kindle should update |
| `STALE_AFTER_HOURS` | `5` | Age at which a forecast gets the "out of date" mark |
| `LOW_BATTERY_PERCENT` | `20` | Level at which the battery icon appears |
| `ROTATION` | `clockwise` | Or `counterclockwise`, if the picture is upside down in your case |
| `SCREEN_LANGUAGE` | `pl` | Polish. Use `en` for English |

Keep gaps between updates under about 10 hours: the Kindle script treats a wait of more than 12 hours as an error, and some room is needed for early wake-ups and clock changes.

### Language

For English, set `SCREEN_LANGUAGE: en` in `renderer/compose.yml` and run `docker compose up -d` again. The same forecast in Polish:

![The Screen on a winter day, in Polish](docs/images/screen-winter.png)

To add another language, add a set of texts to [`renderer/src/language.ts`](renderer/src/language.ts), allow its code in `renderer/src/settings.ts` and run the tests. They check that the longest texts fit.

### Saved data

The last good forecast and a battery log (`battery.csv`) are kept in the Docker volume `data`.

## Step 2: Prepare the Kindle

> [!WARNING]
> A jailbreak can leave the Kindle unusable. Do this only with one you can afford to lose.
>
> **Never factory reset or deregister it.** Amazon ended support for this model on 20 May 2026 and says a reset device cannot be registered or used again.

1. Charge it fully.
2. Check the firmware under Settings → Menu → Device Info. This guide was tested on **5.3.7.3**, the last version.
3. If yours is older, update **before** jailbreaking. Several owners who did it the other way round got stuck. Install one file at a time:

   | You have | Install, in order |
   |---|---|
   | 5.3.2 to 5.3.7.2 | [5.3.7.3][fw5373] |
   | 5.1.0 to 5.1.2 | [5.3.2.1][fw5321], then 5.3.7.3 |
   | Older than 5.1.0 | [5.1.0][fw510], then 5.3.2.1, then 5.3.7.3 |

   To install a file, copy it to the top folder of the Kindle's USB drive, eject, unplug, then choose Settings → Menu → **Update Your Kindle**. These update paths come from Amazon's and owners' reports; they were not needed on the test device.

## Step 3: Jailbreak it

All packages are by NiLuJe and are linked from the first post of the [MobileRead Snapshots thread][snap].

1. Download `kindle-jailbreak-1.16.N` and unpack it. Copy **the contents of** the inner `kindle-5.4-jailbreak.zip`, not the zip itself, to the top folder of the Kindle's USB drive. Do not rename anything.
2. Eject, unplug and choose **Update Your Kindle**. `**** JAILBREAK ****` appears at the bottom of the screen. Restart the Kindle.
3. Download the Rescue Pack (`kindle-rp-20180530.N`) and USBNetwork (`0.22.N`, the `touch_pw` install file).
4. **Remove the labels from both packages.** On 5.3.7.3 the unchanged files do not install: the menu stays grey and the Kindle deletes them. [`tools/strip-ota-labels.py`](tools/strip-ota-labels.py) removes the labels and signs the file again. The contents stay the same.

   ```sh
   python tools/strip-ota-labels.py original.bin KEY.pem relabelled.bin
   ```

   `KEY.pem` is the updater signing key that ships inside the jailbreak archive.

5. Install the relabelled Rescue Pack, then the relabelled USBNetwork, one at a time, with **Update Your Kindle**. Do not restart the Kindle while a custom `.bin` file is still on its drive.

KUAL, a launcher many guides mention, is not needed.

**If "Update Your Kindle" is grey:** check that you copied the contents and not the zip, remove any other `.bin` files, restart the Kindle and copy the files again.

## Step 4: Turn on SSH over Wi-Fi

Wi-Fi logins need a key, because passwords do not work over Wi-Fi on this firmware.

1. Create a key on your computer:

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/kindle
   ```

2. Connect the Kindle by USB. Add the contents of `~/.ssh/kindle.pub` to `usbnet/etc/authorized_keys` on its drive.
3. In `usbnet/etc/config`, set the two lines below. Keep Unix (LF) line endings.

   ```sh
   USE_WIFI="true"
   USE_WIFI_SSHD_ONLY="true"
   ```

4. Eject, unplug and join Wi-Fi. Type `;un` in the Kindle's search bar **once**. It is an on/off switch and shows no message.
5. Type `;711` to see the Kindle's address, then log in:

   ```sh
   ssh -i ~/.ssh/kindle root@KINDLE_IP
   ```

6. Reserve that address in your router.
7. Block Amazon updates: create an empty **folder** called `update.bin.tmp.partial` in the top folder of the USB drive. Do this last, because it can also block your own packages.

SSH does not start by itself after a restart. Type `;un` again.

### Wi-Fi problems

The test Kindle could not see a Wi-Fi 6 network with mixed WPA2/WPA3 security. It joined a separate network made for it. Which setting was to blame is not known, so try a simple 2.4 GHz WPA2 network if yours does not appear.

## Step 5: Show the picture by hand

Over SSH, with the Kindle awake:

```sh
curl -s -f -m 20 -o /tmp/screen.png "http://RENDERER_IP:8090/screen.png"
/usr/sbin/eips -f -g /tmp/screen.png
```

The Kindle's own top bar soon draws over the picture. That is expected: the normal interface is still running.

With the default `ROTATION`, the home button is on the right. If that does not suit your case, use `counterclockwise`.

## Step 6: Install the Kindle script

The script is [`kindle/kindle-weather.sh`](kindle/kindle-weather.sh). It does not start on boot yet.

1. In a copy of [`kindle/config.example`](kindle/config.example) named `config`, put your server's address. Keep LF line endings.
2. Copy both files to the Kindle:

   ```sh
   ssh -i ~/.ssh/kindle root@KINDLE_IP "mkdir -p /var/local/kindle-weather"
   ssh -i ~/.ssh/kindle root@KINDLE_IP "cat > /var/local/kindle-weather/kindle-weather.sh" < kindle/kindle-weather.sh
   ssh -i ~/.ssh/kindle root@KINDLE_IP "cat > /var/local/kindle-weather/config" < config
   ```

3. Check that no Windows line endings got in. This must print `0` for both files:

   ```sh
   ssh -i ~/.ssh/kindle root@KINDLE_IP "cd /var/local/kindle-weather; grep -c \$'\r' kindle-weather.sh config"
   ```

4. Log in and start it:

   ```sh
   sh /var/local/kindle-weather/kindle-weather.sh start
   ```

The normal interface stops, the Screen appears and the Kindle goes to sleep. This ends your SSH session.

**To log in again,** press the power button once and wait about 15 seconds. The Kindle does an update, then stays awake for 5 minutes.

| Command | What it does |
|---|---|
| `start` | Starts the updates |
| `stop` | Stops them and brings back the normal Kindle |
| `status` | Shows whether it runs, and the last log lines |
| `update` | Does one update without sleeping |

The log is `/var/local/kindle-weather/log`.

### How the two halves talk

| Request | Reply |
|---|---|
| `GET /screen.png?battery=73` | The Screen, from a newly fetched forecast |
| `GET /screen-stale.png?battery=73` | The same Screen with the "out of date" mark |

- **Images:** 600x800 portrait PNG, 8-bit greyscale using 16 levels, no alpha, not interlaced.
- **`X-Next-Update-Seconds`**, on the first reply: how long to sleep.
- **`X-Stale-After-Seconds`**, on the first reply: how long the picture can be trusted.
- **`battery`** is the charge in percent. Without it the request is only a preview.
- **If Open-Meteo is down,** the Renderer uses its last good forecast and adds the mark itself when that gets too old. With no forecast at all it answers `503`.

On each update the script:

1. Turns Wi-Fi on and waits up to a minute for a connection.
2. Downloads both images. If either fails, it keeps the old pair.
3. Shows the first image. If the download failed and the trusted time has passed, it shows the marked one.
4. Turns Wi-Fi off and sleeps for the given time. If that is missing, under 1 minute or over 12 hours, it sleeps 2 hours.

Found on the test Kindle, in case you write your own:

- Only `/dev/rtc1` can wake it. Scripts for other Kindles use `rtc0` and fail.
- `rtcwake -d /dev/rtc1 -m mem -s SECONDS` sets the alarm and sleeps in one step. The often quoted `-m no` fails with "short write", because this BusyBox is too old for it.
- The date can jump by years when Wi-Fi connects, and `/proc/uptime` stops during sleep. The script times the "too old" deadline with `/sys/class/rtc/rtc1/since_epoch` instead.
- `stop lab126_gui` stops the normal interface but leaves SSH and Wi-Fi running.

To test the script on a computer, without a Kindle: `sh kindle/test/run.sh`.

[kindle-touch-weather](https://github.com/ichebyki/kindle-touch-weather) and [onlinescreensaver](https://github.com/poja1993/onlinescreensaver) are finished projects for the same Kindle that use another sleep method.

## Back to a normal Kindle

1. Press the power button, log in over SSH and run `sh /var/local/kindle-weather/kindle-weather.sh stop`.
2. If you cannot log in, hold the power button until the Kindle restarts. The script does not start on boot, so the normal Kindle comes back.

The jailbreak leaves the normal reader working. No factory reset is needed.

## Working on the Renderer

Needs Node.js 22.18 or newer. There is no build step.

```sh
cd renderer
npm ci
npm test
npm run typecheck
LATITUDE=52.23 LONGITUDE=21.01 npm start
```

## Credits

- Weather: [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The free service is for non-commercial use. Keep the credit line on the Screen.
- Font: [IBM Plex Sans Condensed](https://github.com/IBM/plex), SIL Open Font License 1.1, see [`renderer/fonts/LICENSE.txt`](renderer/fonts/LICENSE.txt).
- Jailbreak, Rescue Pack and USBNetwork: NiLuJe and the [MobileRead](https://www.mobileread.com/forums/) community.
- The layout is based on a photo of a similar display shared online.

The sample pictures and test data show central Warsaw.

## Licence

The code is under the [MIT License](LICENSE). The font and the weather data keep their own licences, listed above.

[snap]: https://www.mobileread.com/forums/showthread.php?t=225030
[fw5373]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/update_kindle_5.3.7.3.bin
[fw5321]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/Update_kindle_5.3.2.1.bin
[fw510]: https://s3.amazonaws.com/G7G_FirmwareUpdates_WebDownloads/Update_kindle_5.1.0.bin

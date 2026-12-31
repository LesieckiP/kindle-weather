#!/bin/sh
# Runs on the Kindle Touch: wake, get the latest Screen, show it, sleep.
# usage: kindle-weather.sh start | stop | status | update
# Must keep LF line endings. The shell and tools are BusyBox 1.17 from 2010.

PATH=$PATH:/usr/sbin:/usr/bin:/sbin:/bin
DIR=${KINDLE_WEATHER_DIR:-/var/local/kindle-weather}
RTC=${KINDLE_WEATHER_RTC:-/sys/class/rtc/rtc1/since_epoch}

FALLBACK_SLEEP=7200     # when the Renderer gives no usable number
MIN_SLEEP=60
MAX_SLEEP=43200
WIFI_WAIT=60            # seconds to wait for a connection
GAUGE_WAIT=25           # the battery reading is only refreshed after 20 s awake
STAY_AWAKE=300          # after the power button, so there is time to log in

SELF=$DIR/kindle-weather.sh
PID_FILE=/var/run/kindle-weather.pid
[ -n "$KINDLE_WEATHER_DIR" ] && PID_FILE=$DIR/pid
LOG=$DIR/log

# Seconds on the clock that also wakes the Kindle. Unlike the date it does not
# jump when Wi-Fi connects, and unlike the uptime it keeps counting in sleep.
ticks() { cat "$RTC"; }

log() {
    echo "$(ticks) $(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"
}

trim_log() {
    [ "$(wc -l < "$LOG")" -gt 1000 ] || return 0
    tail -n 500 "$LOG" > "$LOG.new" && mv "$LOG.new" "$LOG"
}

is_number() {
    case $1 in
        '' | *[!0-9]* | ??????????*) return 1 ;;
    esac
}

wifi() { lipc-set-prop com.lab126.cmd wirelessEnable "$1"; }

wait_for_wifi() {
    waited=0
    while [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" != CONNECTED ]; do
        [ $waited -lt $WIFI_WAIT ] || return 1
        sleep 1
        waited=$((waited + 1))
    done
}

# header FILE NAME: prints the number in a reply header.
header() {
    tr -d '\r' < "$1" | sed -n "s/^$2: *\([0-9][0-9]*\)\$/\1/p" | head -n 1
}

fetch() {
    curl -s -f --connect-timeout 10 -m 30 -D "$DIR/$1.head" -o "$DIR/$1.new" "$RENDERER_URL/$1.png$query" &&
        [ -s "$DIR/$1.new" ]
}

# Replaces the saved pair only when both images have arrived.
download() {
    battery=$(lipc-get-prop com.lab126.powerd battLevel 2>/dev/null)
    query=
    is_number "$battery" && query="?battery=$battery"
    asked=$(ticks)
    fetch screen && fetch screen-stale || return 1

    trusted=$(header "$DIR/screen.head" X-Stale-After-Seconds)
    is_number "$trusted" || trusted=0
    rm -f "$DIR/deadline"
    mv "$DIR/screen.new" "$DIR/screen.png" &&
        mv "$DIR/screen-stale.new" "$DIR/screen-stale.png" &&
        echo "$asked $((asked + trusted))" > "$DIR/deadline"
}

# A clock that went backwards was reset, so the age is unknown: treat as Stale.
is_stale() {
    from= until=
    [ -f "$DIR/deadline" ] && read from until < "$DIR/deadline"
    is_number "$from" && is_number "$until" || return 0
    now=$(ticks)
    [ "$now" -lt "$from" ] || [ "$now" -ge "$until" ]
}

show() {
    [ -s "$DIR/$1.png" ] || return 0
    eips -f -g "$DIR/$1.png" > /dev/null
    sleep 3     # let the panel finish before anything sleeps
}

# One Update. Leaves the seconds to sleep in $next.
update() {
    next=$FALLBACK_SLEEP
    wifi 1
    if wait_for_wifi && download; then
        seconds=$(header "$DIR/screen.head" X-Next-Update-Seconds)
        if is_number "$seconds" && [ "$seconds" -ge $MIN_SLEEP ] && [ "$seconds" -le $MAX_SLEEP ]; then
            next=$seconds
        fi
        show screen     # the Renderer marks this one itself if it is already Stale
        result=ok
    elif is_stale; then
        show screen-stale
        result=failed,stale
    else
        show screen
        result=failed
    fi
    log "update=$result wifi_wait=$waited next=$next battery=$(gasgauge-info -s 2>/dev/null) $(gasgauge-info -m 2>/dev/null) $(gasgauge-info -v 2>/dev/null)"
    trim_log
}

# Without this a quick Update would report the same battery level for ever.
# The new reading is sent with the next Update.
wait_for_gauge() {
    [ -n "$woke" ] || return 0
    left=$((GAUGE_WAIT - $(ticks) + woke))
    [ $left -gt 0 ] && [ $left -le $GAUGE_WAIT ] && sleep $left
    return 0
}

# Sleeps for $1 seconds. Returns 1 if something else woke the Kindle early.
deep_sleep() {
    before=$(ticks)
    # Sets the alarm, then suspends. It gives up before suspending if the alarm fails.
    rtcwake -d /dev/rtc1 -m mem -s "$1" > /dev/null 2>&1
    code=$?
    woke=$(ticks)
    slept=$((woke - before))
    log "slept=$slept of $1 code=$code"
    [ $slept -ge $(($1 - 30)) ] && return 0
    if [ $code -ne 0 ]; then
        sleep "$1"      # could not suspend: wait awake rather than loop
        return 0
    fi
    return 1
}

run() {
    echo $$ > "$PID_FILE"
    log "started"
    initctl status lab126_gui | grep -q start/ && stop lab126_gui
    lipc-set-prop com.lab126.powerd preventScreenSaver 1
    sleep 2
    while :; do
        update
        if [ -n "$pressed" ]; then
            pressed=
            log "staying awake for $STAY_AWAKE s"
            sleep $STAY_AWAKE
            next=$((next - STAY_AWAKE))
            [ $next -ge $MIN_SLEEP ] || next=$MIN_SLEEP
        fi
        wifi 0
        sleep 2
        wait_for_gauge
        deep_sleep $next || pressed=1
    done
}

running() {
    [ -f "$PID_FILE" ] && pid=$(cat "$PID_FILE") && kill -0 "$pid" 2>/dev/null
}

load_config() {
    [ -f "$DIR/config" ] && . "$DIR/config"
    [ -n "$RENDERER_URL" ] || { echo "Set RENDERER_URL in $DIR/config" >&2; exit 1; }
}

case $1 in
    start)
        load_config
        running && { echo "Already running"; exit 0; }
        setsid sh "$SELF" run < /dev/null > /dev/null 2>&1 &
        ;;
    run)
        load_config
        run
        ;;
    update)
        load_config
        update
        tail -n 1 "$LOG"
        ;;
    stop)
        running && kill "$pid"
        rm -f "$PID_FILE"
        wifi 1
        lipc-set-prop com.lab126.powerd preventScreenSaver 0
        initctl status lab126_gui | grep -q start/ || start lab126_gui
        ;;
    status)
        if running; then echo "Running"; else echo "Not running"; fi
        [ -f "$LOG" ] && tail -n 10 "$LOG"
        ;;
    *)
        echo "usage: $0 start | stop | status | update" >&2
        exit 2
        ;;
esac

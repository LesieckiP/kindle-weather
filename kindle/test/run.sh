#!/bin/sh
# Tests kindle-weather.sh on a computer, with stand-ins for the Kindle's own commands.
# usage: sh kindle/test/run.sh
SCRIPT=$(cd "$(dirname "$0")/.." && pwd)/kindle-weather.sh
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/bin"
export T KINDLE_WEATHER_DIR="$T/dir" KINDLE_WEATHER_RTC="$T/rtc" PATH="$T/bin:$PATH"

fake() { { echo '#!/bin/sh'; cat; } > "$T/bin/$1"; chmod +x "$T/bin/$1"; }
fake lipc-get-prop <<'X'
case $2 in cmState) cat "$T/wifi" ;; battLevel) cat "$T/battery" ;; esac
X
fake lipc-set-prop <<'X'
echo "set $2 $3" >> "$T/calls"
X
fake gasgauge-info <<'X'
echo 73%
X
fake eips <<'X'
echo "show $(cat "$3")" >> "$T/calls"
X
fake sleep <<'X'
echo "sleep $1" >> "$T/calls"
X
fake initctl <<'X'
cat "$T/gui"
X
fake stop <<'X'
echo "stop $1" >> "$T/calls"; echo "$1 stop/waiting" > "$T/gui"
X
fake start <<'X'
echo "start $1" >> "$T/calls"; echo "$1 start/running" > "$T/gui"
X
# Replies with the file named after the image; no file means the request fails.
fake curl <<'X'
while [ $# -gt 1 ]; do
    case $1 in -D) head=$2; shift ;; -o) out=$2; shift ;; esac
    shift
done
echo "get $1" >> "$T/calls"
name=${1##*/}; name=${name%%.png*}
[ -f "$T/server/$name" ] || exit 22
cat "$T/server/$name" > "$out"; cat "$T/server/headers" > "$head"
X
# Moves the clock on by the next number in $T/sleeps, then ends the test run.
fake rtcwake <<'X'
echo "rtcwake $*" >> "$T/calls"
read slept code rest < "$T/sleeps" || { kill $PPID; exit 0; }
sed -i 1d "$T/sleeps"
echo $(($(cat "$T/rtc") + slept)) > "$T/rtc"
exit $code
X

setup() {
    rm -rf "$T/dir" "$T/server"; mkdir "$T/dir" "$T/server"
    cp "$SCRIPT" "$T/dir/"
    echo 'RENDERER_URL=http://renderer:8090' > "$T/dir/config"
    echo 1000 > "$T/rtc"; echo CONNECTED > "$T/wifi"; echo 73 > "$T/battery"
    echo 'lab126_gui start/running' > "$T/gui"; : > "$T/calls"; : > "$T/sleeps"
    serve new 7000 18000
}
serve() {
    mkdir -p "$T/server"
    echo "$1" > "$T/server/screen"; echo "$1-marked" > "$T/server/screen-stale"
    printf 'HTTP/1.1 200 OK\r\nX-Next-Update-Seconds: %s\r\nX-Stale-After-Seconds: %s\r\n\r\n' "$2" "$3" > "$T/server/headers"
}
script() { sh "$T/dir/kindle-weather.sh" "$@" > "$T/out" 2>&1; }
at() { echo "$1" > "$T/rtc"; }

failures=0
has() { grep -qF -- "$1" "$T/calls" "$T/out" || { echo "FAIL $test: expected '$1' in:"; cat "$T/calls" "$T/out"; failures=$((failures + 1)); }; }
hasnt() { ! grep -qF -- "$1" "$T/calls" "$T/out" || { echo "FAIL $test: did not expect '$1'"; failures=$((failures + 1)); }; }
again() { : > "$T/calls"; }

test='good Update'; setup; script update
has 'get http://renderer:8090/screen.png?battery=73'
has 'get http://renderer:8090/screen-stale.png?battery=73'
has 'show new'; hasnt 'new-marked'; has 'next=7000 '

test='no battery reading is invented'; setup; : > "$T/battery"; script update
has 'get http://renderer:8090/screen.png'; hasnt 'png?'

test='failure keeps the Screen, then marks it'; setup; script update; rm -r "$T/server"; again
at 18999; script update; has 'show new'; hasnt 'marked'; has 'next=7200 '
at 19000; script update; has 'show new-marked'

test='half a pair is not used'; setup; script update; serve newer 7000 18000; rm "$T/server/screen-stale"; again
script update; has 'show new'; hasnt 'show newer'; has 'update=failed '

test='a reset clock counts as Stale'; setup; script update; rm -r "$T/server"; again
at 5; script update; has 'show new-marked'

test='no Wi-Fi'; setup; script update; echo NA > "$T/wifi"; again
script update; hasnt 'get '; has 'show new'; has 'wifi_wait=60 '

test='first Update fails'; setup; rm -r "$T/server"; script update; hasnt 'show '; has 'next=7200 '

for bad in 59 43201 '' abc -5 99999999999; do
    test="unusable sleep '$bad'"; setup; serve new "$bad" 18000; script update; has 'next=7200 '
done
for good in 60 43200; do
    test="usable sleep $good"; setup; serve new $good 18000; script update; has "next=$good "
done

test='loop'; setup; echo '7000 0' > "$T/sleeps"; script run
has 'stop lab126_gui'; has 'set preventScreenSaver 1'; has 'set wirelessEnable 0'
has 'rtcwake -d /dev/rtc1 -m mem -s 7000'; hasnt 'sleep 300'
[ "$(grep -c '^show' "$T/calls")" = 2 ] || { echo "FAIL $test: expected 2 Updates"; failures=$((failures + 1)); }

test='battery reading is refreshed before sleeping again'; setup; echo '7000 0' > "$T/sleeps"; script run; has 'sleep 25'

test='power button gives time to log in'; setup; echo '100 0' > "$T/sleeps"; script run
has 'sleep 300'; has '-s 6700'

test='alarm failure waits awake'; setup; echo '0 1' > "$T/sleeps"; script run
has 'sleep 7000'; hasnt 'sleep 300'

test='stop restores the interface'; setup; echo 'lab126_gui stop/waiting' > "$T/gui"; script stop
has 'start lab126_gui'; has 'set preventScreenSaver 0'; has 'set wirelessEnable 1'

test='no address'; setup; rm "$T/dir/config"; script update; has 'Set RENDERER_URL'; hasnt 'show '

test='line endings'; ! grep -q "$(printf '\r')" "$SCRIPT" || { echo "FAIL CR in script"; failures=$((failures + 1)); }

[ $failures = 0 ] && echo "All tests passed" || { echo "$failures failed"; exit 1; }

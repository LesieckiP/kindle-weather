# usage: shots.sh OUTDIR
for v in ${VARIANTS:-A B C D}; do for d in dzis:ok burza:both mroz:stale; do
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=1100,760 --virtual-time-budget=5000 --screenshot="$1/$v-${d%:*}.png" "file:///E:/Projects/kindle-weather/prototype/screen/index.html?variant=$v&data=${d%:*}&state=${d#*:}" 2>/dev/null
done; done

# PROTOTYPE - throwaway. Fetches real forecasts for Szczecin Warszewo into data.js. Run: python fetch.py
import json, urllib.request
C="latitude=53.47&longitude=14.55&timezone=Europe/Warsaw&timeformat=unixtime"
H="&hourly=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,weather_code"
D="&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,wind_gusts_10m_max,uv_index_max,sunrise,sunset,moon_phase"
get=lambda u: json.load(urllib.request.urlopen(u))
out={"dzis":get(f"https://api.open-meteo.com/v1/forecast?{C}&past_days=1&forecast_days=4&current=temperature_2m,weather_code,is_day{H}{D}")}
# Open-Meteo applies one fixed UTC offset per response, so past summer days need an explicit +2 zone
for name,a,b,hour,tz in [("burza","2026-07-31","2026-08-04",14,"Etc/GMT-2"),("mroz","2026-01-31","2026-02-04",8,"Europe/Warsaw")]:
    d=get(f"https://historical-forecast-api.open-meteo.com/v1/forecast?{C.replace("Europe/Warsaw",tz)}&start_date={a}&end_date={b}{H}{D}")
    i=24+hour; h=d["hourly"]; t=h["time"][i]
    d["current"]={"time":t,"temperature_2m":h["temperature_2m"][i],"weather_code":h["weather_code"][i],"is_day":int(d["daily"]["sunrise"][1]<t<d["daily"]["sunset"][1])}
    out[name]=d
for k,d in out.items():
    print(k,d["current"],{q:v for q,v in d["daily"].items() if q!="time"})
open("data.js","w",newline="\n").write("window.DATA="+json.dumps(out)+";\n")

# Kindle Weather

A retired Kindle Touch used as a weather-only display in the living room, showing one fixed location.

## Language

**Display**:
The Kindle Touch dedicated to showing the Screen. It is not used for reading.
_Avoid_: Reader, tablet, client

**Screen**:
The complete landscape picture shown on the Display at any moment, covering current conditions, the day's curve and the next three days.
_Avoid_: Dashboard, page, view

**Renderer**:
The home-server service that turns a forecast into a Screen.
_Avoid_: Backend, API, generator

**Update**:
One cycle in which the Display wakes, obtains the latest Screen, shows it and sleeps again.
_Avoid_: Refresh, sync, poll

**Update time**:
The moment the forecast on the Screen was obtained, marked on the day's curve. It is not the current time.
_Avoid_: Clock, current time

**Quiet hours**:
The overnight period in which no Updates happen.
_Avoid_: Night mode, sleep mode

**Stale**:
Describes a Screen whose Update time is too old to trust. It stays visible, marked "nieaktualne", or "out of date" in English.
_Avoid_: Expired, offline

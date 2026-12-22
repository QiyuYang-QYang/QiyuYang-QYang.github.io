---
title: Routelet
year: "2026"
tags: Route planner · Web
url: /routelet/
order: 1
---
A multi-stop route planner, made while planning a winter road trip through northern Arizona. With the start and end fixed, Routelet orders the stops in between by driving time or distance and hands the route to Google Maps for navigation.

Putting stops in order is a small traveling-salesman problem. With up to 16 stops in between, Routelet solves it exactly; beyond that it settles for a close approximation.

Longer trips can be split into days. Each stop carries a visit time, and a dynamic program cuts the ordered route into consecutive days so that the busiest day stays as short as possible within a daily time budget. Stops can be pinned to a given day or marked as a day's first or last. For multi-day trips, Routelet also searches over stop orders, scoring each by its best split rather than by total driving alone.

Road distances come from open routing services (OSRM, Valhalla), places from Photon and Wikipedia, and routes stay in the browser.

Future extension: location-aware narration. As a traveler arrives somewhere, Routelet surfaces what is worth knowing about the place (its history, small stories, what happened nearby) and points to other places within reach. Content comes from Wikipedia and Wikidata by geographic search, is condensed by an in-browser language model, and is read aloud through the browser's speech synthesis, with no paid server or API.

Built with AI coding assistants.

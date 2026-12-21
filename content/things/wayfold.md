---
title: Wayfold
year: "2026"
tags: Route planner · Web
url: /wayfold/
order: 1
---
A multi-stop route planner, made while planning a winter road trip through northern Arizona. With the start and end fixed, Wayfold orders the stops in between by driving time or distance and hands the route to Google Maps for navigation.

Putting stops in order is a small traveling-salesman problem. With up to 16 stops in between, Wayfold solves it exactly; beyond that it settles for a close approximation.

Road distances come from open routing services (OSRM, Valhalla), places from Photon and Wikipedia, and routes stay in the browser.

Future extension: customizable recommendation of stops and itineraries for different purposes (sightseeing, food, art, business meetings), combining semantic matching over place descriptions with time-dependent information such as opening hours and weather. The design keeps every component on open map data and an in-browser language model, with no paid server or API.

Built with AI coding assistants.

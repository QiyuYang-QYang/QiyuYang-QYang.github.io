"""Preview just Routelet on the local machine. Requires Python 3.8+."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


def main():
    folder = Path(__file__).resolve().parents[1] / "routelet"
    handler = partial(SimpleHTTPRequestHandler, directory=str(folder))
    # Keep storage on the same origin on later runs.
    with ThreadingHTTPServer(("127.0.0.1", 8354), handler) as server:
        url = "http://127.0.0.1:8354/"
        print(f"Routelet · {url}   (Ctrl+C to stop)", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

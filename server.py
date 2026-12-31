from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import webbrowser
if __name__ == "__main__":
    home = str(Path(__file__).resolve().parent)
    with ThreadingHTTPServer(("127.0.0.1",8765), partial(SimpleHTTPRequestHandler,directory=home)) as srv:
        url = "http://127.0.0.1:8765/"
        print("Midnight Cue: " + url + "\nClose this terminal to stop the local server.")
        webbrowser.open(url)
        srv.serve_forever()

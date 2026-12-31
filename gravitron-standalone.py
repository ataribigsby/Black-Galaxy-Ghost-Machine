"""Build the portable, offline edition from the same instrument as Studio 79."""
from pathlib import Path
import base64,sys
here=Path(__file__).resolve().parent
font=base64.b64encode((here/'media/unbounded.woff2').read_bytes()).decode()
license=(here/'Unbounded-OFL.txt').read_text()
code=(here/'parts/gravitron.js').read_text()
Path(sys.argv[1]).write_text('''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#110d19">
<title>The Gravitron • Studio 79</title>
<style>body{margin:0;background:#110d19}@font-face{font-family:Unbounded;font-weight:200 900;src:url(data:font/woff2;base64,'''+font+''') format('woff2')}</style>
<!-- '''+license+''' -->
<div id="instrument"></div>
<script>'''+code+'''
createGravitron(document.getElementById('instrument'));
</script></html>''')

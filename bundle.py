from pathlib import Path
import base64,re
def read(n):return Path('docs',n).read_text(encoding='utf-8')
html=re.sub('<link rel="manifest".*?</head>','</head>',read('index.html'))
css=read('style.css').replace('peaks.svg','data:image/svg+xml;base64,'+base64.b64encode(read('peaks.svg').encode()).decode())
html=html.replace('</head>','<style>'+css+'</style></head>')
js='\n'.join(read(n) for n in ['model.js','sync.js','connect.js'])+'\n'+read('app.js').split("if('serviceWorker'")[0]
html=html.split('<script')[0]+'<script>'+js+'</script></body></html>'
Path('ATLAS.html').write_text(html,encoding='utf-8')

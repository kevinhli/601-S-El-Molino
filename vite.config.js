import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync, appendFileSync } from 'node:fs'

export default defineConfig({
  base: './',
  plugins: [{
    name: 'inline-brand',
    transformIndexHtml: { order:'pre', handler(html){
      return html.replaceAll('./src/mark.svg','data:image/svg+xml;base64,'+readFileSync('src/mark.svg').toString('base64'))
    }}
  },viteSingleFile(),{
    name:'licenses',
    enforce:'post',
    writeBundle(){
      const path='docs/index.html'
      const licenses=['three','lucide','@fontsource-variable/dm-sans'].map(name=>
        readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n')
      appendFileSync(path,'\n<!--\n'+licenses.replaceAll('--','—')+'\n-->\n')
    }
  }],
  build: { outDir: 'docs', emptyOutDir: true },
})

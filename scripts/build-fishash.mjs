
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist/fishash');
const models=['tank','tank_long','tank_bow'];
const files=Object.fromEntries([
  ['logo.jpg',['fishash/logo.jpg','image/jpeg']],
  ...models.flatMap(model=>[
    ['fresh/models/'+model+'.glb',['fresh/models/'+model+'.glb','model/gltf-binary']],
    ['fresh/thumbs/'+model+'.webp',['fresh/thumbs/'+model+'.webp','image/webp']]
  ])
]);
const assets=Object.fromEntries(await Promise.all(Object.entries(files).map(async ([key,[file,mime]])=>{
  const data=await readFile(path.join(root,'public',file));
  return [key,'data:'+mime+';base64,'+data.toString('base64')];
})));
const bundle=await build({
  absWorkingDir:root,entryPoints:['src/fishash/main.js'],outfile:'fishash.js',write:false,
  bundle:true,minify:true,format:'iife',platform:'browser',target:'es2022',charset:'utf8',
  loader:{'.woff2':'dataurl','.woff':'dataurl'},legalComments:'inline'
});
const js=bundle.outputFiles.find(file=>file.path.endsWith('.js')).text;
const css=bundle.outputFiles.find(file=>file.path.endsWith('.css')).text;
const licenses=await Promise.all(['three','lucide','@fontsource-variable/inter'].map(async name=>
  name+'\n'+await readFile(path.join(root,'node_modules',name,'LICENSE'),'utf8')));
const template=await readFile(path.join(root,'fishash.html'),'utf8');
const standalone=template
  .replaceAll('/fishash/logo.jpg',assets['logo.jpg'])
  .replace('</head>','<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>\n</head>')
  .replace('<script type="module" src="/src/fishash/main.js"></script>',()=>{
    const notices=licenses.join('\n\n').replace(/<\/script/gi,'<\\/script');
    const code=('window.FISHASH_ASSETS='+JSON.stringify(assets)+';\n'+js).replace(/<\/script/gi,'<\\/script');
    return '<script type="text/plain" id="licenses">'+notices+'</script><script type="module">'+code+'</script>';
  });
const installable=standalone.replace('</head>',
  '<meta name="fishash-installable" content="yes">\n'+
  '<meta name="apple-mobile-web-app-capable" content="yes">\n'+
  '<link rel="manifest" href="./manifest.webmanifest">\n'+
  '<link rel="apple-touch-icon" href="./logo.jpg">\n</head>');
const manifest=JSON.stringify({
  id:'./',name:'Fishash',short_name:'Fishash',start_url:'./',scope:'./',display:'standalone',
  background_color:'#101024',theme_color:'#101024',lang:'vi',
  icons:[{src:'./logo.jpg',sizes:'1280x1280',type:'image/jpeg',purpose:'any'}]
},null,2)+'\n';
const hash=createHash('sha256').update(installable).update(manifest).digest('hex').slice(0,12);
const generic=await readFile(path.join(root,'scripts/service-worker.js'),'utf8');
const worker=generic.replace('AquaSave:','Fishash:').replace('__AQUASAVE_BUILD__',hash)
  .replace("'app-icon-192.png', 'app-icon-512.png', 'apple-touch-icon.png', /* asset list */","'logo.jpg'");

await mkdir(out,{recursive:true});
await Promise.all([
  writeFile(path.join(out,'Fishash.html'),standalone),
  writeFile(path.join(out,'index.html'),installable),
  writeFile(path.join(out,'manifest.webmanifest'),manifest),
  writeFile(path.join(out,'sw.js'),worker),
  writeFile(path.join(out,'logo.jpg'),await readFile(path.join(root,'public/fishash/logo.jpg')))
]);
console.log('Fishash '+hash+' · HTML '+(Buffer.byteLength(standalone)/1024/1024).toFixed(2)+' MiB');

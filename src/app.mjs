import { CanvasView } from './canvas.mjs';
import { FocusDock } from './dock.mjs';

const api=window.focusDock;
const app=document.getElementById('app');
const status=document.getElementById('status');
const empty=document.getElementById('canvas-empty');
const projectLabel=document.getElementById('project-label');
const mapMeta=document.getElementById('map-meta');
const zoomLabel=document.getElementById('zoom-label');
let project=null;

function setStatus(text){status.textContent=text;}
let canvas;
const dock=new FocusDock({root:app,api,onMode:()=>requestAnimationFrame(()=>canvas?.fit()),onClearSelection:()=>canvas?.select(null)});
canvas=new CanvasView({canvas:document.getElementById('canvas'),world:document.getElementById('world'),edges:document.getElementById('edges'),onSelect:(node,map)=>dock.setSelection(node,map),onStatus:({scale})=>zoomLabel.textContent=`${Math.round(scale*100)}%`});

function loadMap(codemap){canvas.setMap(codemap);empty.classList.toggle('hidden',Boolean(codemap?.nodes?.length));mapMeta.textContent=`${codemap?.nodes?.length||0} files`;dock.setSelection(null,codemap);}

function renderProjectTree(files=[]){
  const tree=document.getElementById('project-tree');
  const groups=new Map();
  for(const file of files.slice(0,120)){const parts=file.path.split('/');const group=parts.length>1?parts.shift():'root';if(!groups.has(group))groups.set(group,[]);groups.get(group).push({name:parts.join('/')||file.path,path:file.path});}
  tree.innerHTML='';
  for(const [group,items] of groups){const folder=document.createElement('div');folder.className='tree-row folder open';folder.innerHTML=`<span>⌄</span><b>${group}</b>`;tree.appendChild(folder);for(const item of items.slice(0,24)){const row=document.createElement('button');row.className='tree-row file';row.dataset.path=item.path;row.innerHTML=`<i class="file-dot ${/css|html/.test(item.path)?'mint':/json|yaml/.test(item.path)?'yellow':''}"></i><span>${item.name}</span>`;row.addEventListener('click',()=>{tree.querySelectorAll('.file').forEach(el=>el.classList.remove('active'));row.classList.add('active');canvas.selectPath(item.path);});tree.appendChild(row);}}
}

async function openProject(){setStatus('Scanning project…');try{const result=await api.openProject();if(result.canceled){setStatus('Open canceled');return;}project=result.project;projectLabel.textContent=`${project.name} · ${project.fileCount} files`;renderProjectTree(project.files||[]);loadMap(result.codemap);setStatus(result.codemap.source==='structural'?'Structural map ready':'Cached map loaded');}catch(error){setStatus(error.message||String(error));}}

async function generate(){if(!project){setStatus('Open a project first');return;}const button=document.getElementById('generate');button.disabled=true;button.textContent='Generating…';setStatus('AI is analyzing the project…');try{const result=await api.generateCodemap(document.getElementById('query').value);if(!result.ok)throw new Error(result.error);loadMap(result.codemap);setStatus('AI codemap ready');}catch(error){setStatus(error.message||String(error));if(String(error.message||error).toLowerCase().includes('api key'))openSettings();}finally{button.disabled=false;button.textContent='✦ Generate';}}

async function saveCanvas(){try{const result=await api.saveCanvas(canvas.serialize());setStatus(result.canceled?'Save canceled':`Saved ${result.path}`);}catch(error){setStatus(error.message||String(error));}}
async function openCanvas(){try{const result=await api.openCanvas();if(!result.canceled){canvas.restore(result.data);empty.classList.add('hidden');mapMeta.textContent=`${result.data.map?.title||'Canvas'} · opened file`;dock.setSelection(null,result.data.map);setStatus(`Opened ${result.path}`);}}catch(error){setStatus(error.message||String(error));}}

const settingsModal=document.getElementById('settings-modal');
async function openSettings(){const settings=await api.getSettings();document.getElementById('base-url').value=settings.baseUrl||'';document.getElementById('model').value=settings.model||'';document.getElementById('language').value=settings.language||'Русский';document.getElementById('api-key').value='';document.getElementById('key-state').textContent=settings.hasApiKey?`Key saved · ${settings.storageProtected?'OS encryption':'file permissions only'}`:'No API key saved';settingsModal.classList.remove('hidden');}
function closeSettings(){settingsModal.classList.add('hidden');}
document.getElementById('settings-form').addEventListener('submit',async(event)=>{event.preventDefault();await api.setSettings({apiKey:document.getElementById('api-key').value,baseUrl:document.getElementById('base-url').value,model:document.getElementById('model').value,language:document.getElementById('language').value});closeSettings();setStatus('AI settings saved');});
document.getElementById('clear-key').addEventListener('click',async()=>{await api.setSettings({clearApiKey:true});closeSettings();setStatus('API key removed');});

document.getElementById('open-project').addEventListener('click',openProject);document.getElementById('empty-open').addEventListener('click',openProject);document.getElementById('generate').addEventListener('click',generate);document.getElementById('save-canvas').addEventListener('click',saveCanvas);document.getElementById('open-canvas').addEventListener('click',openCanvas);document.getElementById('fit-view').addEventListener('click',()=>canvas.fit());
document.getElementById('pan-tool').addEventListener('click',()=>setTool('pan'));document.getElementById('select-tool').addEventListener('click',()=>setTool('select'));
function setTool(tool){canvas.setTool(tool);document.querySelectorAll('.button.tool').forEach((button)=>button.classList.toggle('active',button.id.startsWith(tool)));setStatus(`${tool[0].toUpperCase()+tool.slice(1)} tool`);}
document.getElementById('settings-open').addEventListener('click',openSettings);document.getElementById('settings-close').addEventListener('click',closeSettings);settingsModal.addEventListener('pointerdown',(event)=>{if(event.target===settingsModal)closeSettings();});
document.getElementById('window-min').addEventListener('click',()=>api.minimize());document.getElementById('window-max').addEventListener('click',()=>api.toggleMaximize());document.getElementById('window-close').addEventListener('click',()=>api.close());
window.addEventListener('keydown',(event)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='o'){event.preventDefault();openProject();}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();saveCanvas();}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='j'){event.preventDefault();dock.setMode('chat');document.getElementById('chat-input').focus();}if(event.key==='Escape')closeSettings();});
api.version().then((version)=>setStatus(`Ready · v${version}`)).catch(()=>setStatus('Ready'));

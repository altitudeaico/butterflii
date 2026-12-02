// Explicit staging assembly. This script never deploys or changes the production build.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist-staging');
const origin='https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev';
if(process.env.BUTTERFLII_ENVIRONMENT!=='staging')throw Error('Explicit staging environment required');
if(process.env.HQ_URL!=='https://ypyxshljancxlvtjlpyo.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(process.env.HQ_PUBLISHABLE_KEY||''))throw Error('HQ public configuration required');
execFileSync(process.execPath,[path.join(root,'scripts/build-public.cjs')],{cwd:root,stdio:'inherit'});
execFileSync(process.platform==='win32'?'npm.cmd':'npm',['run','build'],{cwd:path.join(root,'hq'),stdio:'inherit',env:{...process.env,VITE_SUPABASE_URL:process.env.HQ_URL,VITE_SUPABASE_ANON_KEY:process.env.HQ_PUBLISHABLE_KEY,VITE_STAGING_COMMERCE_ORIGIN:origin}});
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(path.join(root,'dist-public'),out,{recursive:true});fs.cpSync(path.join(root,'hq/dist'),path.join(out,'hq'),{recursive:true});
for(const p of ['server','database','docs','.env','.dev.vars','package.json','wrangler.jsonc'])if(fs.existsSync(path.join(out,p)))throw Error('Private source entered staging output');
if(!fs.existsSync(path.join(out,'hq/index.html'))||!fs.existsSync(path.join(out,'hq/sw.js')))throw Error('HQ assembly incomplete');
console.log('Built separate dist-staging storefront and HQ. No deployment performed.');

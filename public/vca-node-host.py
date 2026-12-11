#!/usr/bin/env python3
"""VCA Genesis local RPC node controller. Linux, Python 3.10+, local Docker Compose.
No remote command endpoint, credentials, shell execution, validator registration, or disk formatting.
"""
import argparse, datetime, hmac, json, os, pathlib, re, secrets, shutil, subprocess, threading, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--network", choices=["flare", "coston2"], default="coston2")
    parser.add_argument("--tag", required=True, help="Reviewed official stable version tag (vX.Y.Z)")
    parser.add_argument("--data-dir", required=True, help="Dedicated, existing mounted SSD directory")
    args = parser.parse_args()
    if not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", args.tag):
        parser.error("Use an explicit stable version tag, not latest")
    if os.name != "posix" or not pathlib.Path("/proc/meminfo").exists():
        parser.error("Linux host required")
    if os.geteuid() == 0:
        parser.error("Run as a non-root operator with authorized Docker access")
    base = pathlib.Path(args.data_dir).resolve(strict=True)
    if not base.is_dir() or not os.access(base, os.W_OK):
        parser.error("Select an existing writable SSD directory")
    root = base / ("vca-rpc-" + args.network)
    if root.is_symlink():
        parser.error("Refusing a symlink node directory")
    root.mkdir(mode=0o700, exist_ok=True)
    project = "vca-rpc-" + args.network
    port = 8765
    origin = "http://127.0.0.1:" + str(port)
    token = secrets.token_urlsafe(32)
    lock = threading.Lock()
    required = 250 if args.network == "coston2" else 1000
    chain_id = 114 if args.network == "coston2" else 14
    # Explicit local socket; no arbitrary docker host or shell from a request.
    docker = ["docker", "--host", "unix:///var/run/docker.sock"]
    compose = docker + ["compose", "-p", project, "-f", str(root / "compose.json")]
    def command(cmd, timeout=30):
        env = {k:v for k,v in os.environ.items() if not k.startswith("DOCKER_") and not k.startswith("COMPOSE_")}
        return subprocess.run(cmd, cwd=root, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                              text=True, timeout=timeout, check=False)
    def write_once(path, obj):
        # Existing configuration must match; don't silently replace an existing node or version.
        try:
            with path.open("x", encoding="utf-8") as out:
                json.dump(obj, out, indent=2)
        except FileExistsError:
            if path.is_symlink() or json.loads(path.read_text()) != obj:
                raise RuntimeError("Existing configuration differs. Review manually; no overwrite.")
    def preflight():
        ram = int(re.search(r"MemTotal:\s+(\d+)", pathlib.Path("/proc/meminfo").read_text()).group(1)) * 1024
        disk = shutil.disk_usage(root)
        cores = os.cpu_count() or 0
        errors = []
        if cores < 4: errors.append("At least 4 logical CPUs required; verify physical cores.")
        if ram < 16_000_000_000: errors.append("At least 16 GB RAM required.")
        if disk.total < required * 1_000_000_000: errors.append("SSD capacity below guideline.")
        if disk.free < 30_000_000_000: errors.append("Less than 30 GB free; expand storage.")
        if not (root / "db").exists() and disk.free < required * 1_000_000_000:
            errors.append("Fresh node requires baseline free storage; allow growth headroom.")
        try:
            if command(docker + ["compose", "version"]).returncode or command(docker + ["info", "--format", "{{.ServerVersion}}"]).returncode:
                errors.append("Local Docker Engine/Compose not accessible.")
        except (OSError, subprocess.TimeoutExpired): errors.append("Local Docker unavailable.")
        return {"cpu":cores,"ramGB":round(ram/1e9,1),"diskTotalGB":round(disk.total/1e9,1),
                "diskFreeGB":round(disk.free/1e9,1),"errors":errors}
    def configure():
        for d in ("db","conf","logs","staking"):
            p=root/d
            if p.is_symlink(): raise RuntimeError("Refusing symlink mount.")
            p.mkdir(mode=0o700,exist_ok=True)
        config={"apis":["avalanche","chain","net","price","subscription","tx","web3"],
                "pruning-enabled":True,"local-txs-enabled":False,
                "api-max-duration":"30s","allow-unprotected-txs":False}
        write_once(root/"conf"/"config.json", config)
        service={"image":"flarefoundation/go-flare:"+args.tag,"restart":"on-failure",
            "environment":{"NETWORK_ID":"flare" if args.network=="flare" else "costwo",
                           "AUTOCONFIGURE_BOOTSTRAP":"1","AUTOCONFIGURE_PUBLIC_IP":"1",
                           "AUTOCONFIGURE_BOOTSTRAP_ENDPOINT":"https://"+args.network+"-bootstrap.flare.network/ext/info"},
            "volumes":[{"type":"bind","source":str(root/d),"target":t} for d,t in
                       (("db","/app/db"),("conf","/app/conf/C"),("logs","/app/logs"),("staking","/root/.avalanchego/staking"))],
            "ports":["127.0.0.1:9650:9650","9651:9651/tcp"]}
        write_once(root/"compose.json", {"services":{"node":service}})
    # No proxy or redirect to another endpoint. RPC stays on loopback.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*a,**kw): return None
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
    def local(path, method=None, params=None):
        try:
            data=json.dumps({"jsonrpc":"2.0","id":1,"method":method,"params":params or []}).encode() if method else None
            req=urllib.request.Request("http://127.0.0.1:9650"+path,data=data,headers={"Content-Type":"application/json"})
            with opener.open(req,timeout=3) as res:
                out=json.loads(res.read(262144))
            return out.get("result") if method else out
        except Exception: return None
    def status():
        running=False; state="not deployed"; logs=""
        if (root/"compose.json").exists():
            try:
                ps=command(compose+["ps","--all","--format","json"],10)
                try:
                    records=json.loads(ps.stdout)
                    if isinstance(records,dict): records=[records]
                except ValueError: records=[json.loads(line) for line in ps.stdout.splitlines() if line.startswith("{")]
                node=next((x for x in records if x.get("Service")=="node"),None)
                if node: state=str(node.get("State","unknown"));running=state=="running"
                if node: logs=command(compose+["logs","--tail","30","--no-color","node"],10).stdout[-7000:]
            except Exception: state="Docker status unavailable"
        health=local("/ext/health") if running else None
        chain=local("/ext/C/rpc","eth_chainId") if running else None
        valid=chain==hex(chain_id)
        block=local("/ext/C/rpc","eth_getBlockByNumber",["latest",False]) if valid else None
        sync=local("/ext/C/rpc","eth_syncing") if valid else None
        try: age=round(datetime.datetime.now(datetime.timezone.utc).timestamp()-int(block["timestamp"],16))
        except Exception: age=None
        return {"source":"local host report (not independently attested)","network":args.network,"imageTag":args.tag,
            "observedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"container":state,
            "chainId":chain,"block":block.get("number") if isinstance(block,dict) else None,
            "blockAgeSeconds":age,"syncing":sync,"healthy":bool(valid and isinstance(health,dict) and health.get("healthy") is True and sync is False and age is not None and -30<=age<60),
            "diskFreeGB":round(shutil.disk_usage(root).free/1e9,1),"logs":logs}
    page="""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VCA Node Host</title><style>body{background:#091523;color:#e9f4ff;font:16px system-ui;margin:0}main{max-width:950px;margin:auto;padding:28px}h1{font-size:36px}button{padding:12px;background:#244d70;color:white;border:1px solid #5985a4;border-radius:8px;margin:4px;cursor:pointer}pre{overflow:auto;max-height:380px;background:#111f30;padding:16px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.rack{background:#183049;border:1px solid #55748c;border-radius:9px;padding:18px}.rack b{display:block;font-size:20px}.muted{color:#a9bbd0}</style></head><body><main><small>VCA GENESIS / PRIVATE NODE CONTROL</small><h1>Physical RPC host</h1><p class="muted">Actual Docker operations on your authorized Linux machine. No validator stake or public RPC. Review hardware, version and hosting costs before deployment.</p><div class="grid"><div class="rack">Network<b id="network">—</b></div><div class="rack">Container<b id="container">—</b></div><div class="rack">Chain health<b id="health">—</b></div><div class="rack">Latest block<b id="block">—</b></div></div><p><button id="check">Check host</button><button id="start">Deploy / start</button><button id="stop">Stop</button><button id="refresh">Refresh status</button><button id="export">Export status to VCA</button></p><p id="message" role="status"></p><pre id="output"></pre><h2>Recent node logs</h2><pre id="logs"></pre></main><script>
const token=TOKEN;let latest=null,busy=false;
const el=id=>document.getElementById(id);
async function get(){if(busy)return;try{const r=await fetch('/status');if(!r.ok)throw Error('Status unavailable');latest=await r.json();el('network').textContent=latest.network;el('container').textContent=latest.container;el('health').textContent=latest.healthy?'Synced / healthy':'Not verified healthy';el('block').textContent=latest.block?BigInt(latest.block).toString():'—';el('logs').textContent=latest.logs||'No logs';}catch(e){el('message').textContent=e.message;}}
async function act(action){if(busy)return;if(action==='start'&&!confirm('Start the real node on this host? Docker will pull the pinned image and use CPU, storage and network bandwidth.'))return;if(action==='stop'&&!confirm('Stop the RPC node? Its data will remain.'))return;busy=true;el('message').textContent='Running '+action+'…';try{const r=await fetch('/action',{method:'POST',headers:{'Content-Type':'application/json','X-VCA-Token':token},body:JSON.stringify({action})});const data=await r.json();el('output').textContent=JSON.stringify(data,null,2);el('message').textContent=r.ok?'Command finished. Check actual health.':'Command failed or blocked.';}catch(e){el('message').textContent=e.message;}finally{busy=false;get();}}
el('check').onclick=()=>act('preflight');el('start').onclick=()=>act('start');el('stop').onclick=()=>act('stop');el('refresh').onclick=get;el('export').onclick=()=>{if(!latest)return;const {logs,...report}=latest;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vca-node-status.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};get();setInterval(get,15000);
</script></body></html>""".replace("TOKEN",json.dumps(token))
    class Handler(BaseHTTPRequestHandler):
        def allowed(self):
            return self.headers.get("Host")=="127.0.0.1:"+str(port) and self.headers.get("Origin") in (None,origin)
        def reply(self,code,data,typ="application/json"):
            body=data.encode() if isinstance(data,str) else json.dumps(data).encode()
            self.send_response(code);self.send_header("Content-Type",typ);self.send_header("Content-Length",str(len(body)))
            self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("X-Frame-Options","DENY");self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
            self.end_headers();self.wfile.write(body)
        def do_GET(self):
            if not self.allowed(): return self.reply(403,{"error":"Local access only"})
            if self.path=="/": return self.reply(200,page,"text/html; charset=utf-8")
            if self.path=="/status":
                if not lock.acquire(blocking=False): return self.reply(409,{"error":"Operation in progress"})
                try: return self.reply(200,status())
                finally: lock.release()
            return self.reply(404,{"error":"Not found"})
        def do_POST(self):
            if not self.allowed() or self.headers.get("Origin")!=origin or not hmac.compare_digest(self.headers.get("X-VCA-Token",""),token):
                return self.reply(403,{"error":"Forbidden"})
            if self.path!="/action": return self.reply(404,{"error":"Not found"})
            try:
                length=int(self.headers.get("Content-Length","0"))
                if not 0<length<=256: raise ValueError()
                action=json.loads(self.rfile.read(length)).get("action")
            except Exception: return self.reply(400,{"error":"Invalid request"})
            if action not in ("preflight","start","stop"): return self.reply(400,{"error":"Unknown action"})
            if not lock.acquire(blocking=False): return self.reply(409,{"error":"Operation in progress"})
            try:
                if action=="preflight": return self.reply(200,preflight())
                if action=="start":
                    report=preflight()
                    if report["errors"]: return self.reply(400,report)
                    configure()
                    result=command(compose+["up","-d"],600)
                else:
                    if not (root/"compose.json").exists(): return self.reply(400,{"error":"No node configuration"})
                    result=command(compose+["stop"],90)
                return self.reply(200 if result.returncode==0 else 500,{"exitCode":result.returncode,"output":result.stdout[-8000:]})
            except (OSError,RuntimeError,ValueError,subprocess.TimeoutExpired) as e:
                return self.reply(500,{"error":str(e)[:500]})
            finally: lock.release()
    print("Private console:",origin,"— for a remote host use an SSH local port forward. Never expose port 8765.")
    ThreadingHTTPServer(("127.0.0.1",port),Handler).serve_forever()

if __name__=="__main__":
    main()

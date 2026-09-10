import WebSocket from 'ws';

async function main() {
  const res = await fetch('http://localhost:9222/json');
  const targets = await res.json();
  const target = targets.find(t => t.url.includes('localhost:3001'));
  if (!target) {
    console.error('Page target not found');
    process.exit(1);
  }
  const wsUrl = target.webSocketDebuggerUrl;
  console.log('Connecting to Page DevTools:', wsUrl);
  const ws = new WebSocket(wsUrl);
  
  ws.on('open', () => {
    console.log('Enabling runtime and logs...');
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
    ws.send(JSON.stringify({ id: 2, method: 'Log.enable' }));
    
    // Evaluate if the extension injected anything or send a message
    setTimeout(() => {
      ws.send(JSON.stringify({
        id: 3,
        method: 'Runtime.evaluate',
        params: {
          expression: 'console.log("Checking for extension script..."); typeof window.__uiMapInjected !== "undefined" ? window.__uiMapInjected : "not injected"'
        }
      }));
    }, 1000);
  });
  
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('PAGE Console:', msg.params.args.map(a => a.value || a.unserializableValue || JSON.stringify(a)));
    } else if (msg.id === 3) {
      console.log('Evaluation Result:', msg.result || msg.error);
    } else {
      console.log('PAGE Message:', msg);
    }
  });

  setTimeout(() => {
    ws.close();
    console.log('Finished');
    process.exit(0);
  }, 5000);
}

main().catch(console.error);

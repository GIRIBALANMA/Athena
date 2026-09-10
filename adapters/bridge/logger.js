import http from 'http';

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/log') {
    console.log('[EXTENSION LOG]:', url.searchParams.get('msg'));
  }
  res.writeHead(200, { 'Access-Control-Allow-Origin': '*' });
  res.end('ok');
});

server.listen(9000, '127.0.0.1', () => {
  console.log('Logger listening on port 9000');
});

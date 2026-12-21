const net = require('net');

const server = net.createServer((clientSocket) => {
  const upstream = net.connect(3000, '::1');
  clientSocket.pipe(upstream).pipe(clientSocket);
  upstream.on('error', () => clientSocket.destroy());
  clientSocket.on('error', () => upstream.destroy());
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log('[IPv4 Bridge] 127.0.0.1:3000 is already in use; bridge not needed.');
  } else {
    console.error('[IPv4 Bridge] Listener error:', err.message);
  }
});

server.listen(3000, '127.0.0.1', () => {
  console.log('[IPv4 Bridge] 127.0.0.1:3000 -> [::1]:3000 active.');
});

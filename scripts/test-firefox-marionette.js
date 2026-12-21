const net = require('net');
const cp = require('child_process');

const profileDir = cp.execSync('mktemp -d').toString().trim();
const ff = cp.spawn('/usr/bin/firefox', [
  '--headless',
  '--marionette',
  '--profile', profileDir,
  'http://127.0.0.1:3000/login'
], { stdio: 'ignore' });

let msgId = 1;
function send(socket, command, params = {}) {
  const payload = JSON.stringify([0, msgId++, command, params]);
  socket.write(`${Buffer.byteLength(payload, 'utf8')}:${payload}`);
}

setTimeout(() => {
  const socket = net.connect(2828, 'localhost');
  let buf = '';

  socket.on('data', (data) => {
    buf += data.toString('utf8');
    while (true) {
      const colonIdx = buf.indexOf(':');
      if (colonIdx === -1) break;
      const len = parseInt(buf.slice(0, colonIdx), 10);
      if (isNaN(len)) { buf = ''; break; }
      if (buf.length < colonIdx + 1 + len) break;
      const raw = buf.slice(colonIdx + 1, colonIdx + 1 + len);
      buf = buf.slice(colonIdx + 1 + len);
      handleMessage(JSON.parse(raw));
    }
  });

  let step = 0;
  function handleMessage(msg) {
    console.log('Marionette incoming:', JSON.stringify(msg).slice(0, 200));

    if (step === 0) {
      step++;
      send(socket, 'WebDriver:newSession', { capabilities: {} });
    } else if (step === 1) {
      step++;
      // Check console errors and document state
      send(socket, 'WebDriver:executeScript', {
        script: `
          return {
            title: document.title,
            activeElement: document.activeElement ? document.activeElement.tagName : null,
            buttons: Array.from(document.querySelectorAll('button')).map(b => ({
              text: b.innerText.trim(),
              disabled: b.disabled,
              className: b.className
            })),
            inputs: Array.from(document.querySelectorAll('input')).map(i => ({
              name: i.name,
              value: i.value,
              placeholder: i.placeholder,
              disabled: i.disabled
            }))
          };
        `
      });
    } else if (step === 2) {
      step++;
      console.log('PAGE STATE IN FIREFOX:', JSON.stringify(msg, null, 2));

      // Now simulate clicking the numpad button "1"
      send(socket, 'WebDriver:executeScript', {
        script: `
          const btn1 = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === '1');
          if (btn1) {
            btn1.click();
            return { clicked: true, pinInputVal: document.querySelector('input[name="pin"]').value };
          }
          return { clicked: false, error: 'Button 1 not found' };
        `
      });
    } else if (step === 3) {
      step++;
      console.log('RESULT OF CLICKING "1":', JSON.stringify(msg, null, 2));

      // Check if button "Unlock Desk" is disabled after typing
      send(socket, 'WebDriver:executeScript', {
        script: `
          const unlockBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Unlock Desk'));
          const pinInput = document.querySelector('input[name="pin"]');
          return {
            pinValue: pinInput ? pinInput.value : null,
            unlockBtnDisabled: unlockBtn ? unlockBtn.disabled : null
          };
        `
      });
    } else if (step === 4) {
      console.log('STATE AFTER CLICK:', JSON.stringify(msg, null, 2));
      socket.end();
      ff.kill();
      process.exit(0);
    }
  }

  socket.on('error', (err) => {
    console.error('Socket error:', err);
    ff.kill();
    process.exit(1);
  });
}, 2500);

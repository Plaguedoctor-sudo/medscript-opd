#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const freezePath = path.resolve(process.cwd(), '.release-freeze');

if (!fs.existsSync(freezePath)) {
  console.log('RELEASE FREEZE: inactive (no .release-freeze marker).');
  process.exit(0);
}

let marker;
try {
  marker = JSON.parse(fs.readFileSync(freezePath, 'utf8'));
} catch {
  marker = { reason: 'Unparsable freeze marker' };
}

console.error('RELEASE FREEZE ACTIVE: packaging and deployment are blocked.');
console.error(`Reason: ${marker.reason || 'security remediation in progress'}`);
console.error(`Started: ${marker.startedAt || 'unknown'}`);
process.exit(1);

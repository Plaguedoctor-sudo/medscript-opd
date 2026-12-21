import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Localhost Connectivity & Runtime Reproducibility Suite', () => {
  const projectRoot = path.resolve(__dirname, '..', '..', '..');

  it('pins the Node runtime used for installs and builds', () => {
    const nvmrc = fs.readFileSync(path.join(projectRoot, '.nvmrc'), 'utf8').trim();
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8')) as {
      engines?: { node?: string };
    };

    expect(nvmrc).toBe('22.24.0');
    expect(packageJson.engines?.node).toBe(nvmrc);

    const vitestBin = path.join(projectRoot, 'node_modules', '.bin', 'vitest');
    expect(fs.existsSync(vitestBin)).toBe(true);
  });

  it('ensures server.js contains automated Node LTS re-exec handler', () => {
    const serverJsPath = path.join(projectRoot, 'server.js');
    const content = fs.readFileSync(serverJsPath, 'utf8');

    expect(content).toContain('process.versions.node');
    expect(content).toContain("'runtime', 'node', 'bin', 'node'");
    expect(content).toContain('spawnSync(localNode');
  });

  it('ensures loopback requests allow plain HTTP without forced TLS redirects', () => {
    const serverJsPath = path.join(projectRoot, 'server.js');
    const content = fs.readFileSync(serverJsPath, 'utf8');

    // Loopback check must be present
    expect(content).toContain("cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost'");
    expect(content).toContain("if (proto === 'http' && !isLoopback)");
  });

  it('keeps strict HSTS on production loopback and neutralizes it only in development', () => {
    const serverJsPath = path.join(projectRoot, 'server.js');
    const content = fs.readFileSync(serverJsPath, 'utf8');

    expect(content).toContain(
      "if (process.env.NODE_ENV === 'production' || process.env.ENABLE_HSTS === 'true')"
    );
    expect(content).toContain("res.setHeader('Strict-Transport-Security', 'max-age=0')");
    expect(content).toContain("res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')");
  });

  it('ensures external LAN clients are redirected to HTTPS to enforce PHI privacy', () => {
    const serverJsPath = path.join(projectRoot, 'server.js');
    const content = fs.readFileSync(serverJsPath, 'utf8');

    expect(content).toContain("res.writeHead(307, {");
    expect(content).toContain("Location: targetUrl");
    expect(content).toContain("decodedUrl.startsWith('/api/ssl/download-ca')");
  });

  it('ensures package.json includes dev and start scripts supporting seamless local connection', () => {
    const pkgPath = path.join(projectRoot, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    expect(pkg.scripts.dev).toBe('node server.js');
    expect(pkg.scripts.start).toBe('node server.js');
    expect(pkg.scripts['dev:http']).toBe('next dev');
    expect(pkg.scripts['start:http']).toBe('next start');
    expect(pkg.scripts.postinstall).toBe('node scripts/ensure-runtime-symlinks.js');
    expect(pkg.scripts['service:start']).toBe('bash scripts/medscript-service.sh start');
    expect(pkg.scripts['service:stop']).toBe('bash scripts/medscript-service.sh stop');
    expect(pkg.scripts['admin:reset']).toBe('node scripts/reset-admin-credentials.js');
  });

  it('ensures reset-admin-credentials.js provides administrative recovery with Node LTS fallback', () => {
    const resetScript = path.join(projectRoot, 'scripts', 'reset-admin-credentials.js');
    expect(fs.existsSync(resetScript)).toBe(true);

    const content = fs.readFileSync(resetScript, 'utf8');
    expect(content).toContain('MEDSCRIPT OPD - ADMINISTRATIVE RECOVERY & RESET TOOL');
    expect(content).toContain('scrypt:v1:');
    expect(content).toContain('runtime');
  });

  it('ensures medscript-service.sh supervisor provides continuous autostart and restart resilience', () => {
    const serviceScript = path.join(projectRoot, 'scripts', 'medscript-service.sh');
    expect(fs.existsSync(serviceScript)).toBe(true);

    const content = fs.readFileSync(serviceScript, 'utf8');
    expect(content).toContain('PORT=3000');
    expect(content).toContain('server.js');
    expect(content).toContain('Auto-restarting in 2s');
    expect(content).toContain('start_service');
    expect(content).toContain('stop_service');
  });

  it('exports the production runtime environment before the fail-closed boot check', () => {
    const serviceScript = path.join(projectRoot, 'scripts', 'medscript-service.sh');
    const content = fs.readFileSync(serviceScript, 'utf8');

    const foreground = content.slice(content.indexOf('start_foreground()'));
    const checkIndex = foreground.indexOf('"$DIR/node_modules/.bin/tsx" scripts/boot-security-check.ts');
    expect(checkIndex).toBeGreaterThan(-1);

    for (const declaration of [
      'export NODE_ENV="${NODE_ENV:-development}"',
      'export PORT=3000',
      'export PHI_PER_RECORD_DEK=true',
    ]) {
      const index = foreground.indexOf(declaration);
      expect(index).toBeGreaterThan(-1);
      expect(index).toBeLessThan(checkIndex);
    }
  });

  it('uses a permission-restricted local KMS fallback without overriding injected keys', () => {
    const serviceScript = path.join(projectRoot, 'scripts', 'medscript-service.sh');
    const content = fs.readFileSync(serviceScript, 'utf8');

    expect(content).toContain('KMS_ENV_FILE="$DIR/security/local-kms.env"');
    expect(content).toContain('[ -n "${MEDSCRIPT_KMS_KEY:-}" ] && return 0');
    expect(content).toContain('chmod 600 "$KMS_ENV_FILE"');
    expect(content).toContain('load_local_kms_keys');
  });

  it('ensures medscript-launcher.sh ensures background service is alive before launching browser', () => {
    const launcherScript = path.join(projectRoot, 'scripts', 'medscript-launcher.sh');
    expect(fs.existsSync(launcherScript)).toBe(true);

    const content = fs.readFileSync(launcherScript, 'utf8');
    expect(content).toContain('http://localhost:3000');
    expect(content).toContain('medscript-service.sh');
  });

  it('ensures install-autostart.sh registers desktop XDG autostart for Linux sessions', () => {
    const installerScript = path.join(projectRoot, 'install-autostart.sh');
    expect(fs.existsSync(installerScript)).toBe(true);

    const content = fs.readFileSync(installerScript, 'utf8');
    expect(content).toContain('.config/autostart');
    expect(content).toContain('X-GNOME-Autostart-enabled=true');
    expect(content).toContain('medscript-service.sh');
  });
});

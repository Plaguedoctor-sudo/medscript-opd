# Local Clinic CA & Server Certificate Rotation (Offline)

This runbook covers rotation of the **local, self-signed clinic PKI** used by MedScript OPD.
It is a local operational procedure on the clinic appliance — **`certificates/` is gitignored
and must never be committed**. Rotation invalidates every device that trusted the old Root CA.

## 1. Preconditions and offline archive

1. Schedule a short local downtime (stop clinical work on workstations).
2. Confirm the running fingerprints so you can prove rotation happened:
   ```bash
   openssl x509 -in certificates/MedScript-Clinic-Root-CA.crt -noout -fingerprint -sha256
   openssl x509 -in certificates/localhost.pem -noout -fingerprint -sha256
   ```
3. Back up `certificates/` to **encrypted offline media** (the script also archives the previous
   pair under `certificates/archive-<UTC timestamp>/`, mode `0700`, gitignored).

## 2. Rotate locally

```bash
cd /home/alpha/medscript-opd
systemctl --user stop medscript
bash scripts/generate-ssl.sh --rotate-ca
systemctl --user restart medscript
```

`--rotate-ca` is explicit: plain `bash scripts/generate-ssl.sh` keeps the existing Root CA and
only reissues the server certificate if missing. Without the flag, no CA rotation occurs.

## 3. Verify on the appliance

```bash
systemctl --user is-active medscript
openssl verify -CAfile certificates/MedScript-Clinic-Root-CA.crt certificates/localhost.pem
openssl x509 -in certificates/MedScript-Clinic-Root-CA.crt -noout -fingerprint -sha256
openssl x509 -in certificates/localhost.pem -noout -fingerprint -sha256 -dates
curl -sk -o /dev/null -w 'HTTPS %{http_code}\n' https://127.0.0.1:3000/
```

Fingerprints must differ from step 1; `openssl verify` must report `OK`; HTTPS must return 200.
Check that `SSL_CERT_PATH` / `SSL_KEY_PATH` environment overrides in the service unit do not
point to the old archived files (`grep -n SSL_ ~/.config/systemd/user/medscript.service`).

## 4. Re-trust on every clinic device

On every workstation/tablet that trusted the previous CA (this appliance included):

0. On this Linux appliance, the old system-wide CA is root-owned at
   `/usr/local/share/ca-certificates/medscript-clinic-root-ca.crt`. Remove it with
   `sudo rm /usr/local/share/ca-certificates/medscript-clinic-root-ca.crt && sudo update-ca-certificates --fresh`.
   A user-level copy of the new CA can be installed without root at
   `~/.local/share/pki/trust/anchors/medscript-clinic-root-ca.crt` (already installed for
   the `alpha` user on 2026-12-26; verified with `openssl verify`).
1. **Remove** the old `MedScript Clinic Root CA` from the OS/browser trust store.
2. Download the new CA from `https://<server-ip>:3000/MedScript-Clinic-Root-CA.crt`
   (or copy `public/MedScript-Clinic-Root-CA.crt` offline) and install it as a trusted root.
3. Confirm the browser shows a valid padlock with the new CA and no name-mismatch warning.
   Server SANs include `localhost`, `medscript.local`, `<hostname>.local`, `127.0.0.1`, `::1`
   and all local LAN IPv4 addresses detected at generation time. If the LAN IP changed,
   re-run the generator after updating the network interface.

## 5. Rollback

If the new CA cannot be deployed to devices before end of clinic hours, restore the archived
pair from `certificates/archive-<timestamp>/` into `certificates/`, restart `medscript.service`,
and verify HTTPS 200. **Do not delete the archive until the new CA is trusted everywhere.**

## 6. Relationship to git history hygiene

Local PKI files are ignored by `.gitignore` (`/certificates/`). A verified scan of the current
local and remote git history (`git log --all --diff-filter=A --name-only -- '*.pem' '*.key'`)
found **zero** committed `.pem` or `.key` files, so no `git filter-repo` history rewrite is
required for the current repository state. Run a full-history `gitleaks` scan on a host with
`gitleaks` installed before any public release; CI already runs secret scanning on new commits.

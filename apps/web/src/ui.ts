export function renderDashboardHtml(apiBaseUrl: string): string {
  const safeApiUrl = apiBaseUrl.replace(/"/g, '');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ORBIT TRUST — Autonomous AI Agent Trust & Escrow Console</title>
  <style>
    :root { --bg:#060a14; --panel:#0d1424; --border:#1e293b; --text:#e2e8f0; --muted:#94a3b8; --blue:#38bdf8; --cyan:#22d3ee; --violet:#a78bfa; --green:#34d399; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,-apple-system,sans-serif; background:radial-gradient(circle at top right,#0f1d3a,#060a14 55%); color:var(--text); }
    header { padding:20px 32px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
    .brand { font-weight:700; font-size:1.15rem; letter-spacing:0.06em; color:var(--cyan); }
    .tag { font-size:0.78rem; padding:4px 10px; border-radius:999px; border:1px solid #1d4ed8; background:rgba(56,189,248,0.12); color:var(--blue); }
    .tag-violet { border-color:#6d28d9; background:rgba(167,139,250,0.12); color:var(--violet); }
    .tag-green { border-color:#059669; background:rgba(52,211,153,0.12); color:var(--green); }
    main { max-width:1240px; margin:0 auto; padding:24px 32px 48px; display:grid; gap:20px; }
    .grid-4 { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(360px,1fr)); gap:16px; }
    .card { background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:18px 20px; }
    h2 { margin:0 0 12px; font-size:1rem; color:#f8fafc; letter-spacing:0.02em; }
    .metric { font-size:1.6rem; font-weight:700; color:var(--blue); }
    .label { font-size:0.78rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.05em; }
    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:0.8rem; word-break:break-all; color:#cbd5e1; }
    table { width:100%; border-collapse:collapse; font-size:0.85rem; }
    th, td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--border); vertical-align:top; }
    th { color:var(--muted); font-weight:600; font-size:0.75rem; text-transform:uppercase; }
    a { color:var(--cyan); text-decoration:none; }
    a:hover { text-decoration:underline; }
  </style>
</head>
<body>
  <header>
    <div>
      <div class="brand">ORBIT TRUST</div>
      <div style="font-size:0.82rem;color:var(--muted);">Trust Every Agent. Verify Every Action. Settle Every Promise.</div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;">
      <span class="tag" id="net-badge">Stellar Testnet (Loading...)</span>
      <span class="tag tag-violet">Ed25519 Verified Evidence</span>
    </div>
  </header>
  <main>
    <section class="grid-4">
      <div class="card"><div class="label">Network Protocol</div><div class="metric" id="m-protocol">—</div><div class="mono" id="m-ledger">Latest ledger: —</div></div>
      <div class="card"><div class="label">Deployed Contracts</div><div class="metric">5 Live</div><div class="mono">AgentRegistry · PolicyManager · TrustEscrow · ProofVerifier · ReputationRegistry</div></div>
      <div class="card"><div class="label">Indexed Testnet Events</div><div class="metric" id="m-events">—</div><div class="mono">Verified via Soroban RPC</div></div>
      <div class="card"><div class="label">Autonomous Settlement</div><div class="metric" id="m-settlement">—</div><div class="mono" id="m-settlement-ledger">ResearchBot ↔ DataAgent</div></div>
    </section>

    <section class="grid-2">
      <div class="card">
        <h2>Agent Explorer — ResearchBot (Buyer) & DataAgent (Provider)</h2>
        <div id="agents-box" class="mono">Loading live Phase 4 agent identities...</div>
      </div>
      <div class="card">
        <h2>Cryptographic Evidence Verification</h2>
        <div id="evidence-box" class="mono">Loading signed Ed25519 evidence verification...</div>
      </div>
    </section>

    <section class="card">
      <h2>Advanced Cryptography — On-Chain ProofVerifier (Ed25519 · ML-DSA-44 · Groth16 BN254)</h2>
      <div id="crypto-box" class="mono">Loading live ProofVerifier Testnet verification records...</div>
    </section>

    <section class="grid-2">
      <div class="card">
        <h2>Agentic Payments — x402 V2 Live Stellar Testnet</h2>
        <div id="x402-box" class="mono">Loading x402 V2 payment settlement evidence...</div>
      </div>
      <div class="card">
        <h2>MPP Compatibility & Payment Protocol Adapters</h2>
        <div id="mpp-box" class="mono">Loading MPP adapter capabilities...</div>
      </div>
    </section>

    <section class="card">
      <h2>Reputation & Verifiable Agent History — ReputationRegistry (reputation-score-v1)</h2>
      <div id="reputation-box" class="mono">Loading live Testnet ReputationRegistry records...</div>
    </section>

    <section class="card">
      <h2>Agreement & Escrow Lifecycle — Live Stellar Testnet Transactions</h2>
      <table>
        <thead><tr><th>Stage</th><th>Step</th><th>Actor</th><th>Layer</th><th>Status</th><th>Ledger</th><th>Stellar Expert</th></tr></thead>
        <tbody id="tx-rows"><tr><td colspan="7" class="mono">Loading verified Testnet transactions...</td></tr></tbody>
      </table>
    </section>
  </main>
  <script>
    const API = "${safeApiUrl}";
    async function load() {
      try {
        const [net, idx, demo, pv, payDemo, mppCap, repDemo] = await Promise.all([
          fetch(API + '/network').then(r => r.json()),
          fetch(API + '/indexer/status').then(r => r.json()),
          fetch(API + '/agent-runtime/demo-evidence').then(r => r.json()),
          fetch(API + '/crypto/proof-verifier/evidence').then(r => r.json()),
          fetch(API + '/payments/demo-evidence').then(r => r.json()),
          fetch(API + '/mpp/capabilities').then(r => r.json()),
          fetch(API + '/reputation/demo-evidence').then(r => r.json())
        ]);
        if (repDemo.ok && repDemo.available && repDemo.data) {
          const r = repDemo.data;
          const s = r.verifiedOnChainSummary;
          document.getElementById('reputation-box').innerHTML =
            'Contract: <span class="tag tag-green">' + r.contractId + '</span> (WASM SHA-256: ' + r.wasmSha256.slice(0,16) + '...)<br/><br/>' +
            '• <strong>DataAgent Verified On-Chain Summary:</strong> ' + s.total_records + ' records (' + s.completions + ' completion, ' + s.settlements + ' x402 settlement, ' + s.resolved_for_provider + ' dispute resolved for provider) · ' + (Number(s.total_settled_amount)/1e7) + ' XLM verified volume<br/>' +
            '• <strong>Escrow Completion Tx:</strong> <a target="_blank" rel="noopener" href="' + r.transactions.recordCompletion.explorerUrl + '">' + r.transactions.recordCompletion.txHash.slice(0,16) + '...</a> (Ledger ' + r.transactions.recordCompletion.ledger + ')<br/>' +
            '• <strong>x402 Settlement Tx:</strong> <a target="_blank" rel="noopener" href="' + r.transactions.recordPaymentSettlement.explorerUrl + '">' + r.transactions.recordPaymentSettlement.txHash.slice(0,16) + '...</a> (Ledger ' + r.transactions.recordPaymentSettlement.ledger + ')<br/>' +
            '• <strong>On-Chain Security Rejections:</strong> Unauthorized issuer & duplicate source rejected (' + r.negativeOnChainTests.length + '/2 verified)';
        } else {
          document.getElementById('reputation-box').textContent = 'No Phase 7 ReputationRegistry Testnet evidence recorded yet.';
        }
        if (payDemo.ok && payDemo.available && payDemo.data) {
          const x = payDemo.data;
          document.getElementById('x402-box').innerHTML =
            'Protocol: <span class="tag tag-green">x402 V2 (@x402/stellar@2.34.0)</span><br/><br/>' +
            'Resource: ' + x.resource + '<br/>' +
            'Amount: ' + (Number(x.receipt.amount) / 1e7) + ' XLM (' + x.receipt.amount + ' stroops)<br/>' +
            'Receipt ID: ' + x.receipt.receiptId + '<br/>' +
            'Tx: <a target="_blank" rel="noopener" href="' + x.receipt.explorerUrl + '">' + x.receipt.transactionHash.slice(0,16) + '...</a> (Ledger ' + x.receipt.ledger + ')<br/>' +
            'Replay Rejected: <span class="tag tag-green">' + (x.replayProtection.rejected ? 'HTTP ' + x.replayProtection.status : 'UNVERIFIED') + '</span>';
        } else {
          document.getElementById('x402-box').textContent = 'No Phase 6 x402 V2 live Testnet receipt recorded yet.';
        }
        if (mppCap.ok && mppCap.data) {
          const m = mppCap.data;
          document.getElementById('mpp-box').innerHTML =
            'Protocol: <span class="tag tag-violet">MPP (HTTP Payment Auth)</span><br/><br/>' +
            'Supported Headers: ' + Object.values(m.headers).join(', ') + '<br/>' +
            'Stellar Method Supported: <strong>' + String(m.stellarMethodSupported) + '</strong><br/>' +
            'Note: ' + m.note;
        }
        if (pv.ok && pv.available && pv.data) {
          const p = pv.data;
          document.getElementById('crypto-box').innerHTML =
            'Contract: <span class="tag tag-violet">' + p.contractId + '</span> (WASM SHA-256: ' + p.wasmSha256.slice(0,16) + '...)<br/><br/>' +
            '• <strong>Ed25519 (On-Chain):</strong> <a target="_blank" rel="noopener" href="' + p.onChainVerifications.ed25519.explorerUrl + '">' + p.onChainVerifications.ed25519.txHash.slice(0,16) + '...</a> (Ledger ' + p.onChainVerifications.ed25519.ledger + ')<br/>' +
            '• <strong>ML-DSA-44 NIST FIPS 204 (On-Chain):</strong> <a target="_blank" rel="noopener" href="' + p.onChainVerifications.mlDsa44.explorerUrl + '">' + p.onChainVerifications.mlDsa44.txHash.slice(0,16) + '...</a> (Ledger ' + p.onChainVerifications.mlDsa44.ledger + ')<br/>' +
            '• <strong>Groth16 BN254 Spending-Limit ZK (On-Chain Pairing Check):</strong> <a target="_blank" rel="noopener" href="' + p.onChainVerifications.groth16Bn254.explorerUrl + '">' + p.onChainVerifications.groth16Bn254.txHash.slice(0,16) + '...</a> (Ledger ' + p.onChainVerifications.groth16Bn254.ledger + ')';
        }
        if (net.ok) {
          document.getElementById('net-badge').textContent = 'Stellar Testnet · Protocol ' + net.data.protocolVersion;
          document.getElementById('m-protocol').textContent = 'P' + net.data.protocolVersion;
          document.getElementById('m-ledger').textContent = 'Latest ledger: ' + net.data.latestLedger;
        }
        if (idx.ok) {
          document.getElementById('m-events').textContent = String(idx.data.totalIndexedEvents);
        }
        if (demo.ok && demo.available && demo.data) {
          const d = demo.data;
          document.getElementById('m-settlement').textContent = (Number(d.agreement.finalOnChainReleasedAmount) / 1e7) + ' XLM';
          document.getElementById('m-settlement-ledger').textContent = 'CONFIRMED · Ledger ' + d.agreement.settlementLedger;
          document.getElementById('agents-box').innerHTML =
            '<strong>ResearchBot (BUYER)</strong><br/>Owner: ' + d.buyer.ownerPublicKey + '<br/>Key Commitment: ' + d.buyer.keyCommitmentHex.slice(0,24) + '...<br/><br/>' +
            '<strong>DataAgent (PROVIDER)</strong><br/>Owner: ' + d.provider.ownerPublicKey + '<br/>Capability: ' + d.capability.name + ' (' + (Number(d.capability.priceStroops)/1e7) + ' XLM)';
          document.getElementById('evidence-box').innerHTML =
            'Status: <span class="tag tag-green">' + (d.evidence.verification.valid ? 'VERIFIED' : 'INVALID') + '</span><br/><br/>' +
            'Algorithm: ' + d.evidence.algorithm + ' (Key v' + d.evidence.keyVersion + ')<br/>' +
            'Commitment: ' + d.evidence.commitmentHash + '<br/>' +
            'Verified At: ' + d.evidence.verification.verifiedAt + '<br/>' +
            'Source Type: ' + d.evidence.envelope.payload.dataSourceType;
          document.getElementById('tx-rows').innerHTML = d.steps.map(s =>
            '<tr><td>' + s.stage + '</td><td>' + s.step + '</td><td>' + s.actor + '</td><td>' + s.enforcementLayer + '</td>' +
            '<td><span class="tag tag-green">' + (s.txHash ? 'CONFIRMED' : s.status) + '</span></td>' +
            '<td>' + (s.ledger ?? '—') + '</td>' +
            '<td>' + (s.explorerUrl ? '<a target="_blank" rel="noopener" href="' + s.explorerUrl + '">' + s.txHash.slice(0,12) + '...</a>' : 'Off-chain verifier') + '</td></tr>'
          ).join('');
        } else {
          document.getElementById('tx-rows').innerHTML = '<tr><td colspan="7" class="mono">No Phase 4 Testnet run executed yet. Run npm run demo:testnet --workspace=@orbit-trust/demo-agents.</td></tr>';
        }
      } catch (e) {
        document.getElementById('tx-rows').innerHTML = '<tr><td colspan="7" class="mono">Failed to load live API data: ' + String(e) + '</td></tr>';
      }
    }
    load();
  </script>
</body>
</html>`;
}

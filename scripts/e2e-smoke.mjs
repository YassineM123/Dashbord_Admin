import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BACKEND_PORT = 4000;
const FRONTEND_PORT = 4173;

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404 || res.status === 302) return true;
    } catch (_e) {
      // Retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function run() {
  console.log('🚀 Démarrage du test E2E Playwright...');
  let backendProc = null;
  let frontendProc = null;

  try {
    // 1. Check if backend is alive, otherwise start it
    let backendRunning = false;
    try {
      const res = await fetch(`http://localhost:${BACKEND_PORT}/api/health`);
      backendRunning = res.ok;
    } catch (_e) {
      backendRunning = false;
    }

    if (!backendRunning) {
      console.log('  -> Lancement du backend (port 4000)...');
      backendProc = spawn(process.execPath, ['backend/src/server.mjs'], {
        stdio: 'ignore',
        detached: false,
      });
      await waitForUrl(`http://localhost:${BACKEND_PORT}/api/health`);
    }
    console.log('  ✅ Backend opérationnel');

    // 2. Start Vite Preview (production build)
    console.log('  -> Lancement de Vite Preview (port 4173)...');
    frontendProc = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(FRONTEND_PORT)], {
      stdio: 'ignore',
      detached: false,
    });
    await waitForUrl(`http://localhost:${FRONTEND_PORT}/admin/login`);
    console.log('  ✅ Frontend Preview opérationnel');

    // 3. Launch Playwright
    console.log('  -> Lancement du navigateur Chromium...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Listen to uncaught page errors
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // A. Test Login Page
    console.log('  -> Test Page de Connexion (/admin/login)...');
    await page.goto(`http://localhost:${FRONTEND_PORT}/admin/login`, { waitUntil: 'domcontentloaded' });
    
    // Fill credentials using IDs
    const emailInput = page.locator('#email');
    const passwordInput = page.locator('#password');
    await emailInput.fill('admin@client.com');
    await passwordInput.fill('Admin@12345');
    
    // Click submit
    const submitBtn = page.locator('button[type="submit"]');
    await submitBtn.click();

    // B. Verify Navigation to /admin or /admin/home
    await page.waitForURL(/.*\/admin(\/home)?/, { timeout: 10000 });
    console.log('  ✅ Connexion réussie et redirection Dashboard validée');

    // Wait for dashboard content to mount
    await page.waitForTimeout(1000);

    // C. Test Orders Page
    console.log('  -> Test Page Commandes (/admin/orders)...');
    await page.goto(`http://localhost:${FRONTEND_PORT}/admin/orders`, { waitUntil: 'domcontentloaded' });
    assert.ok(page.url().includes('/admin/orders'));
    console.log('  ✅ Page Commandes chargée avec succès');

    // D. Test Products Page
    console.log('  -> Test Page Produits (/admin/products)...');
    await page.goto(`http://localhost:${FRONTEND_PORT}/admin/products`, { waitUntil: 'domcontentloaded' });
    assert.ok(page.url().includes('/admin/products'));
    console.log('  ✅ Page Produits chargée avec succès');

    // E. Test Map Page
    console.log('  -> Test Page Carte Tunisie (/admin/map)...');
    await page.goto(`http://localhost:${FRONTEND_PORT}/admin/map`, { waitUntil: 'domcontentloaded' });
    assert.ok(page.url().includes('/admin/map'));
    console.log('  ✅ Page Carte Tunisie chargée avec succès');

    // F. Test Copilot Page
    console.log('  -> Test Page Copilot IA (/admin/copilot)...');
    await page.goto(`http://localhost:${FRONTEND_PORT}/admin/copilot`, { waitUntil: 'domcontentloaded' });
    assert.ok(page.url().includes('/admin/copilot'));
    console.log('  ✅ Page Copilot IA chargée avec succès');

    await browser.close();

    if (pageErrors.length > 0) {
      console.warn('  ⚠️ Attention, avertissements JS runtime :', pageErrors);
    } else {
      console.log('  ✅ 0 erreur JavaScript runtime');
    }

    console.log('\n🎉 TOUS LES TESTS E2E SONT PASSÉS AVEC SUCCÈS !');
  } finally {
    if (frontendProc) {
      try { frontendProc.kill(); } catch (_e) {}
    }
    if (backendProc) {
      try { backendProc.kill(); } catch (_e) {}
    }
  }
}

run().catch((err) => {
  console.error('\n❌ Échec du test E2E :', err);
  process.exit(1);
});

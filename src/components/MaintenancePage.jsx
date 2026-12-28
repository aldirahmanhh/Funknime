/** Replaces the whole app while VITE_MAINTENANCE_MODE=true. */
const MaintenancePage = () => (
  <main className="error-container main-container" style={{ minHeight: '100svh' }}>
    <img src="/logo-96.webp" alt="" width="72" height="72" />
    <h1>MrFunk sedang diperbaiki</h1>
    <p className="error-hint">Kami segera kembali. Daftar dan riwayatmu aman di perangkat ini.</p>
  </main>
);

export default MaintenancePage;

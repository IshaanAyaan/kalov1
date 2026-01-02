export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white/70 backdrop-blur">
      <div className="container flex flex-col gap-2 py-6 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
        <p>&copy; {new Date().getFullYear()} Kalo. All rights reserved.</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-medium text-slate-600">Capture checklist</span>
          <ul className="flex flex-wrap gap-3 text-slate-600">
            <li>Diffuse, even lighting</li>
            <li>Face-on labels</li>
            <li>5-10 angles per shelf</li>
            <li>Include barcodes</li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

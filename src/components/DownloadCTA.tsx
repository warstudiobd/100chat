export function DownloadCTA({ downloadUrl }: { downloadUrl: string }) {
  return (
    <section className="section">
      <div className="section-title">
        <span className="bar" /> মোবাইল অ্যাপ ডাউনলোড করুন
      </div>
      <div className="hero" style={{ margin: 0 }}>
        <h1 style={{ fontSize: 20 }}>আরও দ্রুত, আরও নিরাপদ — {""}অ্যাপটি এখনই ডাউনলোড করুন</h1>
        <p>অ্যাপের মাধ্যমে প্রতিদিন ফ্রি বোনাস, এক্সক্লুসিভ অফার এবং সর্বশেষ আপডেট পান।</p>
        <div className="hero-cta">
          <a className="btn" href={downloadUrl}>ডাউনলোড করুন (APK)</a>
        </div>
      </div>
    </section>
  );
}

export default function AuthLayout({
  title = 'Welcome back,',
  accentTitle,
  subtitle,
  children,
  footer,
}) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#dce8f5] px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
      {/* Blurred full-bleed NSCET campus backdrop matching the atmospheric reference */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <img
          src="/nscet-campus.jpg"
          alt=""
          className="h-full w-full scale-105 object-cover object-center blur-[3px] brightness-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/80 via-sky-50/50 to-slate-900/40" />
      </div>

      {/* Top brand bar above the twin floating cards */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1140px] items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <img
            src="/nscet-logo.png"
            alt="NSCET Logo"
            className="h-9 w-9 rounded-xl bg-white/95 p-1 object-contain shadow-sm ring-1 ring-slate-200/80"
          />
          <span className="text-xl font-bold tracking-tight text-[#143d73] drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]">
            NSCET Hostel
          </span>
        </div>
        <p className="hidden font-mono text-xs tracking-wider text-slate-700/85 sm:block">
          Better Stays &nbsp;/&nbsp; Brighter Days
        </p>
      </header>

      {/* Dual separated rounded floating panels */}
      <main className="relative z-10 mx-auto my-auto flex w-full max-w-[1140px] items-center py-2">
        <div className="grid w-full gap-4 lg:grid-cols-2 lg:min-h-[600px]">
          {/* Left Hero Card: NSCET Campus Image + Editorial Typography */}
          <section className="relative hidden overflow-hidden rounded-[26px] border-2 border-white/90 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.3)] lg:flex lg:flex-col lg:justify-between lg:p-9">
            <img
              src="/nscet-campus.jpg"
              alt="Nadar Saraswathi College of Engineering & Technology Campus"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            {/* Balanced gradient scrim so headline pops while NSCET gate & building remain crisp */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(25, 76, 138, 0.78) 0%, rgba(20, 58, 108, 0.45) 45%, rgba(15, 23, 42, 0.30) 100%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 space-y-6">
              {/* Top pill indicator */}
              <div className="flex items-center gap-3">
                <div className="flex items-center -space-x-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/90 bg-white p-0.5 shadow-sm">
                    <img src="/nscet-logo.png" alt="" className="h-full w-full object-contain" />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/90 bg-[#1d4ed8] text-[10px] font-bold text-white shadow-sm">
                    UG
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/90 bg-[#0284c7] text-[10px] font-bold text-white shadow-sm">
                    PG
                  </span>
                </div>
                <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md ring-1 ring-white/30">
                  Boys &amp; CBSE Hostels
                </span>
                <div className="leading-tight text-white/95">
                  <p className="text-xs font-semibold">Vadapudupatti, Theni</p>
                  <p className="text-[11px] text-white/75">Integrated Campus ERP</p>
                </div>
              </div>

              {/* Editorial Serif Headline */}
              <div className="max-w-md pt-2">
                <h2
                  className="text-[44px] font-normal leading-[1.06] tracking-tight text-white drop-shadow-sm"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  Integrated
                  <br />
                  Campus Living,
                  <br />
                  <span className="text-[#93c5fd]">Made Simple.</span>
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/90">
                  Admissions, room &amp; bed allocation, attendance, fee receipts, and student support — unified in one place.
                </p>
              </div>
            </div>

            {/* Bottom subtle campus caption pill */}
            <div className="relative z-10 flex items-center justify-between pt-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-950/45 px-3.5 py-1.5 text-[11px] font-medium text-white/95 backdrop-blur-md ring-1 ring-white/20">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                Nadar Saraswathi College of Engineering &amp; Technology
              </span>
            </div>
          </section>

          {/* Right Form Card */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-[26px] border-2 border-white/95 bg-white px-6 py-8 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.22)] sm:px-11 sm:py-10">
            {/* Soft organic sky-blue curved waves matching the reference card */}
            <svg
              className="pointer-events-none absolute -right-10 -top-10 h-60 w-60 text-[#e5effb]"
              viewBox="0 0 240 240"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M100 0C165 0 240 60 240 155V0H100ZM48 0C68 88 148 145 240 170V0H48Z" opacity="0.9" />
            </svg>
            <svg
              className="pointer-events-none absolute -bottom-12 -right-8 h-56 w-56 text-[#e5effb]"
              viewBox="0 0 240 240"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M240 60C165 78 95 148 75 240H240V60Z" opacity="0.9" />
            </svg>

            <div className="relative z-10 my-auto">
              {/* College Logo Header inside Form Card */}
              <div className="mb-5 flex items-center gap-3">
                <img
                  src="/nscet-logo.png"
                  alt="Nadar Saraswathi College of Engineering & Technology Logo"
                  className="h-12 w-12 rounded-xl bg-white p-1 object-contain shadow-xs ring-1 ring-slate-200/90"
                />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#143d73]">
                    NSCET Hostel Portal
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Nadar Saraswathi College of Engineering &amp; Technology
                  </p>
                </div>
              </div>

              <h1 className="text-[26px] font-medium leading-tight tracking-tight text-slate-900 sm:text-[30px]">
                {title}
                {accentTitle && (
                  <span className="block font-medium text-[#1d5ec4]">{accentTitle}</span>
                )}
              </h1>
              {subtitle && <p className="mt-2 text-xs leading-relaxed text-slate-500">{subtitle}</p>}

              <div className="mt-6">{children}</div>
            </div>

            <p className="relative z-10 mt-6 text-center text-[11px] text-slate-400">
              {footer || '© 2026 NSCET Integrated Hostel Management System · All Rights Reserved.'}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

import { useState } from 'react';

const isSafeLink = link => /^[a-z][a-z0-9+.-]*:\/\//i.test(link || '') && !/^(javascript|data):/i.test(link);

function BankLogo({ logo, label }) {
  const [failed, setFailed] = useState(false);
  // The site is served over HTTPS, so request logos over HTTPS too.
  const src = String(logo || '').replace(/^http:\/\//i, 'https://');

  if (failed || !/^https:\/\//i.test(src)) {
    return (
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#003087] text-lg font-extrabold text-white">
        {label.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <img src={src} alt="" width="48" height="48" referrerPolicy="no-referrer"
      onError={() => setFailed(true)} className="h-12 w-12 rounded-xl bg-white object-contain" />
  );
}

// QPay returns each bank app as { name, description, logo, link }.
export default function QpayBankLinks({ urls, labelClassName = '' }) {
  const banks = (urls || []).filter(bank => isSafeLink(bank.link));
  if (!banks.length) return null;

  return (
    <div className="grid w-full grid-cols-4 gap-x-2 gap-y-4">
      {banks.map(bank => {
        const label = bank.description || bank.name || 'Банк';
        return (
          <a key={bank.link} href={bank.link} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl p-1 transition hover:opacity-80">
            <BankLogo logo={bank.logo} label={label} />
            <span className={`w-full break-words text-center text-[11px] leading-tight ${labelClassName}`}>{label}</span>
          </a>
        );
      })}
    </div>
  );
}

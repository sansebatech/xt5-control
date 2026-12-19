import { t } from '../lib/i18n';

interface AppFooterProps {
  note?: string;
}

export function AppFooter({ note }: AppFooterProps) {
  return (
    <footer className="cc-footer">
      <span>{note ?? 'XT5 Control · Vortex XT5 Dual Pro'}</span>
      <span className="cc-footer__sep" aria-hidden="true">
        ·
      </span>
      <a href="https://ar.sansebatech.com" target="_blank" rel="noopener">
        {t('app.footerDeveloped')}
      </a>
    </footer>
  );
}

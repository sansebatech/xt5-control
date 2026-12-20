// Página dedicada de donaciones voluntarias (ES/EN).

const ALIASES = [
  { id: 'mercadopago', provider: 'Mercado Pago', alias: 'ignasanse', address: false },
  { id: 'astropay', provider: 'AstroPay', alias: 'isanseba', address: false },
  { id: 'usdt', provider: 'USDT', alias: '0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80', address: true },
];

export function renderDonationsPage(ctx, lang) {
  const es = lang === 'es';
  const copy = es
    ? {
        kicker: 'Donaciones voluntarias',
        h1: 'Apoyá el desarrollo de XT5 Control',
        lead: 'XT5 Control es una app open source (MIT), gratis y sin cuentas ni suscripciones. Si te sirve, podés apoyar el mantenimiento con una donación voluntaria: copiá un alias o una dirección y transferí desde tu billetera o exchange.',
        title: 'Gratis, sin cuentas ni suscripciones',
        p1: 'No hay funciones pagas ni publicidad dentro de la app. El código sigue disponible en GitHub para que cualquiera lo use, lo revise o lo mejore. Las donaciones ayudan a sostener el tiempo de desarrollo, las pruebas y las mejoras del proyecto.',
        p2: 'No usamos links de pago ni guardamos datos de tarjetas: solo alias o direcciones para transferir directamente entre cuentas o billeteras.',
        bullets: [
          ['100 % opcional', 'La app funciona completa sin donar y todas las actualizaciones siguen siendo gratuitas.'],
          ['Transferencia directa', 'Copiá un alias o la dirección de USDT y transferí desde la app de tu banco, billetera o exchange.'],
          ['Proyecto independiente', 'No estamos afiliados a Vortex ni MAXWHEEL; las marcas pertenecen a sus dueños.'],
        ],
        aliasLabel: 'Alias',
        astroHint: 'Usuario y alias',
        usdtHint: 'Ethereum (ERC20), Polygon (MATIC) y BEP20',
        copyAlias: 'Copiar alias',
        copyAddress: 'Copiar dirección',
        copiedAlias: 'Copiado ✓',
        copiedAddress: 'Dirección copiada ✓',
        card1Tag: 'Sin funciones pagas',
        card1Title: 'Todo sigue abierto',
        card1Text: 'No hay versión Pro ni funciones bloqueadas: el APK, la web y el código completo son libres y open source.',
        card2Tag: 'Muchas gracias',
        card2Title: 'Cada aporte suma',
        card2Text: 'Si decidís colaborar, gracias de verdad. Si no, podés usar la app igual y compartirla con quien tenga un XT5.',
        card3Tag: 'Más información',
        card3Title: 'Código y descargas',
        card3Text: 'Podés ver el código en GitHub, reportar un error o descargar la última versión desde la página de descargas.',
        noteTitle: 'Sobre las donaciones',
        note: 'Mercado Pago, AstroPay y USDT son servicios externos al proyecto; la donación es voluntaria y no desbloquea funciones ni crea una suscripción. No hay backend propio ni cuentas de usuario.',
        repo: 'Ver en GitHub',
        downloads: 'Ir a descargas',
      }
    : {
        kicker: 'Voluntary donations',
        h1: 'Support XT5 Control development',
        lead: 'XT5 Control is a free open source app (MIT) with no accounts or subscriptions. If it helps you, you can support maintenance with a voluntary donation: copy an alias or address and transfer from your wallet or exchange.',
        title: 'Free, with no accounts or subscriptions',
        p1: 'There are no paid features or ads inside the app. The code stays available on GitHub for anyone to use, review or improve. Donations help sustain development time, testing and project improvements.',
        p2: 'We do not use payment links or store card details: only aliases or addresses so you can transfer directly between accounts or wallets.',
        bullets: [
          ['100% optional', 'The app works fully without donating and all updates remain free.'],
          ['Direct transfer', 'Copy an alias or the USDT address and transfer from your bank app, wallet or exchange.'],
          ['Independent project', 'We are not affiliated with Vortex or MAXWHEEL; brands belong to their owners.'],
        ],
        aliasLabel: 'Alias',
        astroHint: 'User and alias',
        usdtHint: 'Ethereum (ERC20), Polygon (MATIC) and BEP20',
        copyAlias: 'Copy alias',
        copyAddress: 'Copy address',
        copiedAlias: 'Copied ✓',
        copiedAddress: 'Address copied ✓',
        card1Tag: 'No paid features',
        card1Title: 'Everything stays open',
        card1Text: 'There is no Pro version or locked features: the APK, web app and full source code are free and open source.',
        card2Tag: 'Thank you',
        card2Title: 'Every contribution helps',
        card2Text: 'If you decide to support, thank you for real. If not, you can still use the app and share it with other XT5 riders.',
        card3Tag: 'More information',
        card3Title: 'Code and downloads',
        card3Text: 'View the code on GitHub, report a bug or download the latest release from the downloads page.',
        noteTitle: 'About donations',
        note: 'Mercado Pago, AstroPay and USDT are services external to the project; donating is voluntary and does not unlock features or create a subscription. There is no own backend or user account.',
        repo: 'View on GitHub',
        downloads: 'Go to downloads',
      };

  const aliasItems = ALIASES.map((item) => {
    const label = item.id === 'astropay' ? copy.astroHint : item.id === 'usdt' ? copy.usdtHint : copy.aliasLabel;
    const btnLabel = item.address ? copy.copyAddress : copy.copyAlias;
    const doneLabel = item.address ? copy.copiedAddress : copy.copiedAlias;
    return `
            <div class="alias-item">
              <span class="alias-info"><b>${item.provider}</b><small>${label}</small></span>
              <code class="alias-value${item.address ? ' is-address' : ''}">${item.alias}</code>
              <button class="alias-copy" type="button" data-copy-alias="${item.alias}" data-label="${btnLabel}" data-copied="${doneLabel}">${btnLabel}</button>
            </div>`;
  }).join('');

  return `
      <div class="page-head">
        <span class="kicker">${copy.kicker}</span>
        <h1>${copy.h1}</h1>
        <p class="lead">${copy.lead}</p>
      </div>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <h2>${copy.title}</h2>
            <p>${copy.p1}</p>
            <p>${copy.p2}</p>
            <ul class="feature-list">
              ${copy.bullets
                .map(([title, text]) => `<li>${ctx.I.check}<span><b>${title}:</b> ${text}</span></li>`)
                .join('\n              ')}
            </ul>
            <p class="fine">${copy.note}</p>
          </div>
          <div class="donate-list" id="donar">
${aliasItems}
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="grid grid--3">
          <article class="card">
            <span class="card-tag">${copy.card1Tag}</span>
            <h3>${copy.card1Title}</h3>
            <p>${copy.card1Text}</p>
          </article>
          <article class="card">
            <span class="card-tag">${copy.card2Tag}</span>
            <h3>${copy.card2Title}</h3>
            <p>${copy.card2Text}</p>
          </article>
          <article class="card">
            <span class="card-tag">${copy.card3Tag}</span>
            <h3>${copy.card3Title}</h3>
            <p>${copy.card3Text}</p>
            <div class="actions">
              <a class="btn btn--small" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}<span>${copy.repo}</span></a>
              <a class="btn btn--small btn--ghost" href="${ctx.rel('downloads')}" data-nav>${copy.downloads}</a>
            </div>
          </article>
        </div>
      </section>

      <section data-reveal>
        <div class="panel changelog-note">
          <h2>${copy.noteTitle}</h2>
          <p>${copy.note}</p>
        </div>
      </section>
    `;
}
